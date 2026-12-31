using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Serilog;
using StackExchange.Redis;
using trading_service.Clients;
using trading_service.Common;
using trading_service.Data;
using trading_service.Messaging;
using trading_service.Middleware;
using trading_service.Services;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
builder.WebHost.UseUrls(builder.Configuration["ASPNETCORE_URLS"] ?? "http://0.0.0.0:5004");

builder.Services.AddControllers().AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddDbContext<TradingDbContext>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("TradingDb")));
// AbortOnConnectFail kapalı: Redis geç açılırsa servis düşmez, bağlanınca devam eder.
builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
{
    var options = ConfigurationOptions.Parse(builder.Configuration.GetConnectionString("Redis")!);
    options.AbortOnConnectFail = false;
    return ConnectionMultiplexer.Connect(options);
});

// Dış çağrıların süresi istek satırına yazılır (LOGGING.md §5)
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<RequestStats>();
static Func<IServiceProvider, DelegatingHandler> Timed(string target) =>
    services => new ExternalCallTimer(target, services.GetRequiredService<IHttpContextAccessor>());

builder.Services.AddHttpClient("Kratos", c => c.Timeout = TimeSpan.FromSeconds(10)).AddHttpMessageHandler(Timed("Kratos"));
builder.Services.AddHttpClient<MarketClient>(c =>
{
    c.BaseAddress = new Uri(builder.Configuration["ServiceUrls:MarketService"]!);
    // market-service çağıran servisi bu anahtarla tanır; anahtar yanlışsa ya da boşsa 401 döner.
    c.DefaultRequestHeaders.TryAddWithoutValidation("X-Internal-Key", builder.Configuration["Internal:ApiKey"] ?? "");
    c.Timeout = TimeSpan.FromSeconds(15);
}).AddHttpMessageHandler(Timed("Market"));

builder.Services.AddSingleton<OutboxSignal>();
builder.Services.AddSingleton<TradingRules>();
builder.Services.AddScoped<OrderService>();
builder.Services.AddScoped<EventHandlers>();
builder.Services.AddHostedService<OutboxPublisher>();
builder.Services.AddHostedService<EventConsumer>();
builder.Services.AddHostedService<MatchingWorker>();

var app = builder.Build();
using (var scope = app.Services.CreateScope())
    scope.ServiceProvider.GetRequiredService<TradingDbContext>().Database.Migrate();

app.UseSerilogRequestLogging(options => options.EnrichDiagnosticContext = (diagnosticContext, context) =>
    context.RequestServices.GetRequiredService<RequestStats>().WriteTo(diagnosticContext));
app.UseMiddleware<KratosMiddleware>();
app.MapControllers();
app.Run();
