using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using portfolio_service.Ask;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.Middleware;
using portfolio_service.Services;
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
        .ConfigureResource(resource => resource.AddService("portfolio-service", serviceVersion: appVersion))
        .WithTracing(tracing => tracing
            .AddAspNetCoreInstrumentation()
            .AddHttpClientInstrumentation()
            .AddSource("Npgsql")
            .AddOtlpExporter());
}

builder.Services.AddControllers()
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<CacheLifetime>();
builder.Services.AddScoped<RequestStats>();

builder.Services.AddHttpClient<IMarketServiceClient, MarketServiceClient>(client =>
{
    client.BaseAddress = new Uri(builder.Configuration["ServiceUrls:MarketService"] ?? "http://localhost:5002");
    // market-service çağıran servisi bu anahtarla tanır; anahtar yanlışsa ya da boşsa 401 döner.
    client.DefaultRequestHeaders.TryAddWithoutValidation("X-Internal-Key", builder.Configuration["Internal:ApiKey"] ?? "");
}).AddHttpMessageHandler(Timed("Market"));

builder.Services.AddHttpClient("Kratos").AddHttpMessageHandler(Timed("Kratos"));

static Func<IServiceProvider, DelegatingHandler> Timed(string target) =>
    services => new ExternalCallTimer(target, services.GetRequiredService<IHttpContextAccessor>());

builder.Services.AddHttpClient<IKratosAdminClient, KratosAdminClient>(client =>
{
    client.BaseAddress = new Uri(builder.Configuration["Kratos:AdminUrl"] ?? "http://kratos:4434");
});

builder.Services.Configure<SmtpOptions>(builder.Configuration.GetSection("Smtp"));
builder.Services.Configure<InviteOptions>(builder.Configuration.GetSection("Invite"));
builder.Services.AddSingleton<IMailSender, SmtpMailSender>();
builder.Services.AddScoped<InviteService>();

// Davet formu oturumsuz: IP başına saatte 5 istek. Gerçek IP'yi nginx X-Real-IP ile verir
// (prod'da Cloudflare'in CF-Connecting-IP'sinden, yalnız Cloudflare adreslerine güvenerek).
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("invite", context => PerIp(context, 5, TimeSpan.FromHours(1)));
    // Tarayıcı hata bildirimi de oturumsuz: IP başına dakikada 20 istek. Log hacmini sınırlar.
    options.AddPolicy("client-errors", context => PerIp(context, 20, TimeSpan.FromMinutes(1)));

    static RateLimitPartition<string> PerIp(HttpContext context, int limit, TimeSpan window)
    {
        var ip = context.Request.Headers["X-Real-IP"].ToString();
        if (string.IsNullOrEmpty(ip)) ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(ip, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = limit,
            Window = window,
            QueueLimit = 0,
        });
    }
});

// "Ekrana sor": katalog açılışta okunur; dosya bozuksa servis başlamaz.
builder.Services.Configure<AskOptions>(builder.Configuration.GetSection("Ask"));
builder.Services.AddSingleton(new ConceptCatalog(Path.Combine(AppContext.BaseDirectory, "Ask", "concepts.json")));
builder.Services.AddSingleton<AskLimiter>();
builder.Services.AddSingleton<ClaudeClient>();
builder.Services.AddHttpClient("VirtualMoney", client => client.Timeout = TimeSpan.FromSeconds(10)).AddHttpMessageHandler(Timed("VirtualMoney"));
builder.Services.AddScoped<VirtualMoneyClient>();
builder.Services.AddScoped<ScreenNumbers>();
builder.Services.AddScoped<AskService>();
builder.Services.AddScoped<AskRecorder>();
builder.Services.AddHostedService<AskRetentionJob>();

builder.Services.AddScoped<PriceAlertChecker>();
builder.Services.AddHostedService<PriceAlertJob>();
builder.Services.AddScoped<SplitAdjuster>();
builder.Services.AddScoped<PortfolioComparer>();
builder.Services.AddScoped<IAssetService, AssetService>();
builder.Services.AddScoped<ITransactionService, TransactionService>();
builder.Services.Configure<AuthOptions>(builder.Configuration.GetSection("Auth"));

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy
            .WithOrigins("http://localhost", "http://localhost:80")
            .AllowAnyMethod()
            .AllowAnyHeader()
            .AllowCredentials());
});

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddOpenApi();
}

builder.WebHost.UseUrls(builder.Configuration["ASPNETCORE_URLS"] ?? "http://0.0.0.0:5001");

var app = builder.Build();

// 2FA yapılandırma kontrolü: hatalı ayar loglanır, servis yine açılır.
var authOptions = app.Services.GetRequiredService<IOptions<AuthOptions>>().Value;
if (authOptions.IsMisconfigured())
    app.Logger.LogError("{Message}", AuthOptions.MisconfiguredMessage);

// Davet ayarı eksikse istekler kaydedilir ama kimseye haber gitmez / onay yapılamaz: açılışta görünür olsun.
var inviteOptions = app.Services.GetRequiredService<IOptions<InviteOptions>>().Value;
if (string.IsNullOrWhiteSpace(inviteOptions.OwnerEmail))
    app.Logger.LogWarning("Invite:OwnerEmail is empty; invite request notifications will fail");
if (string.IsNullOrWhiteSpace(inviteOptions.AdminToken))
    app.Logger.LogWarning("Invite:AdminToken is empty; invite approval endpoint rejects every call");

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// İstek satırına sürenin dağılımı eklenir: KratosMs, MarketMs (LOGGING.md §5)
app.UseSerilogRequestLogging(options => options.EnrichDiagnosticContext = (diagnosticContext, context) =>
    context.RequestServices.GetRequiredService<RequestStats>().WriteTo(diagnosticContext));
app.UseCors();
app.UseRateLimiter();
app.UseMiddleware<KratosMiddleware>();
app.UseMiddleware<CacheLifetimeMiddleware>();
app.MapControllers();

app.Run();
