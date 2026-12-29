using market_service.Caching;
using market_service.Clients;
using market_service.Common;
using market_service.Data;
using market_service.Middleware;
using market_service.Services;
using Microsoft.EntityFrameworkCore;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using Serilog;
using Serilog.Templates;

var builder = WebApplication.CreateBuilder(args);

// Ortak log şeması (LOGGING.md §2). Alan eklersen web/nginx.log.conf ile birlikte değiştir.
const string LogTemplate =
    "{ {timestamp: UtcDateTime(@t), level: @l, message: @m, trace_id: @tr, span_id: @sp, exception: @x, ..@p} }\n";

// Deploy edilen commit'in ilk 7 hanesi (compose APP_VERSION verir); durum şeridindeki sürümle aynı değer.
var appVersion = builder.Configuration["APP_VERSION"];
appVersion = string.IsNullOrWhiteSpace(appVersion) ? "dev" : appVersion[..Math.Min(7, appVersion.Length)];

// Log seviyeleri appsettings/env var'dan okunur (bkz. docs/10-standards/LOGGING.md).
// Container'da JSON, lokal geliştirmede okunabilir metin.
builder.Services.AddSerilog((services, cfg) =>
{
    cfg.ReadFrom.Configuration(builder.Configuration)
       .ReadFrom.Services(services)
       .Enrich.FromLogContext()
       .Enrich.WithProperty("version", appVersion);

    if (builder.Environment.IsDevelopment())
        cfg.WriteTo.Console();
    else
        cfg.WriteTo.Console(new ExpressionTemplate(LogTemplate));
});

// İstek izleri (LOGGING.md §12): gelen istek, dış HTTP çağrıları ve veritabanı sorguları zaman çizgisi olur.
// Hedef adres verilmemişse (prod) hiçbir şey ölçülmez ve gönderilmez. Adresi ve protokolü OTEL_* değişkenleri verir.
if (!string.IsNullOrWhiteSpace(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"]))
{
    builder.Services.AddOpenTelemetry()
        .ConfigureResource(resource => resource.AddService("market-service", serviceVersion: appVersion))
        .WithTracing(tracing => tracing
            .AddAspNetCoreInstrumentation()
            .AddHttpClientInstrumentation()
            .AddSource("Npgsql")
            .AddOtlpExporter());
}

builder.WebHost.UseUrls(builder.Configuration["ASPNETCORE_URLS"] ?? "http://0.0.0.0:5002");

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy
            .WithOrigins("http://localhost", "http://localhost:80")
            .AllowAnyMethod()
            .AllowAnyHeader()
            .AllowCredentials());
});

builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = builder.Configuration.GetConnectionString("Redis");
});

builder.Services.AddDbContext<MarketDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("MarketDb")));

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<RequestStats>();
// Süre sınırı: Frankfurter cevapsız kalırsa hisse fiyatı isteği 100 saniye (varsayılan) beklemez.
builder.Services.AddHttpClient<IFrankfurterClient, FrankfurterClient>(client => client.Timeout = TimeSpan.FromSeconds(10))
    .AddHttpMessageHandler(Timed("Frankfurter"));
builder.Services.AddHttpClient<ITwelveDataClient, TwelveDataClient>();
builder.Services.AddTransient<YahooGate>();
// Sıra: YahooGate dışta (sınır, süre, yeniden deneme), süre ölçümü içte (her deneme ayrı sayılır).
// Süreyi YahooGate verir (sıra beklemesi ve deneme ayrı sınırlıdır); istemcinin kendi süresi kapalıdır.
builder.Services.AddHttpClient<IYahooFinanceClient, YahooFinanceClient>(client => client.Timeout = Timeout.InfiniteTimeSpan)
    .AddHttpMessageHandler<YahooGate>()
    .AddHttpMessageHandler(Timed("Yahoo"));
builder.Services.AddHttpClient<IBorsaIstanbulClient, BorsaIstanbulClient>();
builder.Services.AddHttpClient("Kratos").AddHttpMessageHandler(Timed("Kratos"));

static Func<IServiceProvider, DelegatingHandler> Timed(string target) =>
    services => new ExternalCallTimer(target, services.GetRequiredService<IHttpContextAccessor>());

builder.Services.AddScoped<CacheLifetime>();
builder.Services.AddScoped<CacheStore>();
builder.Services.AddSingleton<InstrumentCatalog>();
builder.Services.AddScoped<InstrumentSyncer>();
builder.Services.AddHostedService<InstrumentSyncJob>();
builder.Services.AddSingleton<IndexMembership>();
builder.Services.AddScoped<IndexConstituentSyncer>();
builder.Services.AddHostedService<IndexConstituentSyncJob>();
builder.Services.AddScoped<IMarketService, MarketService>();
builder.Services.AddScoped<StockSplitService>();
builder.Services.AddScoped<RiskReturnService>();
builder.Services.AddScoped<ISymbolSearchService, SymbolSearchService>();
builder.Services.AddScoped<IMarketOverviewService, MarketOverviewService>();
builder.Services.AddScoped<IPriceHistoryService, PriceHistoryService>();
builder.Services.AddScoped<IPriceOnDateService, PriceOnDateService>();

builder.Services.AddControllers();

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen();
}

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<MarketDbContext>();
    db.Database.Migrate();

    // Arama ilk istekten itibaren çalışsın: liste Twelve Data'ya değil veritabanına bağlı (spec §4.4 Açılış).
    await app.Services.GetRequiredService<InstrumentCatalog>().ReloadAsync(db, CancellationToken.None);
    // Piyasa özetinin BIST 30 tablosu da ilk istekten itibaren tablodaki son listeyle çalışsın.
    await app.Services.GetRequiredService<IndexMembership>().ReloadAsync(db, CancellationToken.None);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// İstek satırına sürenin dağılımı eklenir: KratosMs, YahooMs, CacheHits (LOGGING.md §5)
app.UseSerilogRequestLogging(options => options.EnrichDiagnosticContext = (diagnosticContext, context) =>
    context.RequestServices.GetRequiredService<RequestStats>().WriteTo(diagnosticContext));
app.UseCors();
if (string.IsNullOrEmpty(app.Configuration["Internal:ApiKey"]))
    app.Logger.LogWarning("Internal:ApiKey is empty; every request will be rejected");
// Sıra: önce çağıran servis (anahtar), sonra kullanıcı (oturum).
app.UseMiddleware<InternalKeyMiddleware>();
app.UseMiddleware<KratosMiddleware>();
app.UseMiddleware<CacheLifetimeMiddleware>();
app.MapControllers();

app.Run();
