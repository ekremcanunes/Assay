using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using payment_service.Clients;
using payment_service.Common;
using payment_service.Data;
using payment_service.Messaging;
using payment_service.Middleware;
using payment_service.Services;
using Serilog;
using StackExchange.Redis;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
builder.WebHost.UseUrls(builder.Configuration["ASPNETCORE_URLS"] ?? "http://0.0.0.0:5003");

builder.Services.AddControllers().AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddDbContext<PaymentDbContext>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("PaymentDb")));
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
builder.Services.AddHttpClient<GatewayClient>(c =>
{
    c.BaseAddress = new Uri(builder.Configuration["ServiceUrls:PaymentGateway"]!);
    // Gateway'in sağlayıcıyı beklediği süreden (10 sn) uzun
    c.Timeout = TimeSpan.FromSeconds(15);
}).AddHttpMessageHandler(Timed("Gateway"));
builder.Services.AddHttpClient<MarketClient>(c =>
{
    c.BaseAddress = new Uri(builder.Configuration["ServiceUrls:MarketService"]!);
    // market-service çağıran servisi bu anahtarla tanır; anahtar yanlışsa ya da boşsa 401 döner.
    c.DefaultRequestHeaders.TryAddWithoutValidation("X-Internal-Key", builder.Configuration["Internal:ApiKey"] ?? "");
    c.Timeout = TimeSpan.FromSeconds(10);
}).AddHttpMessageHandler(Timed("Market"));

builder.Services.AddSingleton<OutboxSignal>();
builder.Services.AddSingleton<PaymentSignal>();
builder.Services.AddScoped<Ledger>();
builder.Services.AddScoped<PaymentProcessor>();
builder.Services.AddScoped<EventHandlers>();
builder.Services.AddHostedService<PaymentWorker>();
builder.Services.AddHostedService<OutboxPublisher>();
builder.Services.AddHostedService<EventConsumer>();
builder.Services.AddHostedService<LedgerAuditJob>();

var app = builder.Build();
using (var scope = app.Services.CreateScope())
    scope.ServiceProvider.GetRequiredService<PaymentDbContext>().Database.Migrate();

app.UseSerilogRequestLogging(options => options.EnrichDiagnosticContext = (diagnosticContext, context) =>
    context.RequestServices.GetRequiredService<RequestStats>().WriteTo(diagnosticContext));
app.UseMiddleware<KratosMiddleware>();
app.MapControllers();
app.Run();
