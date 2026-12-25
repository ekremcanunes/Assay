using System.Text.Json;
using System.Text.Json.Serialization;
using payment_gateway.Common;
using payment_gateway.Providers;
using Serilog;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
builder.WebHost.UseUrls(builder.Configuration["ASPNETCORE_URLS"] ?? "http://0.0.0.0:5005");
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddHttpClient<IPaymentProvider, MockProvider>(c =>
{
    c.BaseAddress = new Uri(builder.Configuration["ServiceUrls:MockProvider"]!);
    c.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddHttpClient("payment-service", c =>
{
    c.BaseAddress = new Uri(builder.Configuration["ServiceUrls:PaymentService"]!);
    c.Timeout = TimeSpan.FromSeconds(10);
});

var app = builder.Build();
if (string.IsNullOrEmpty(app.Configuration["MockProvider:WebhookSecret"]))
    app.Logger.LogWarning("MockProvider:WebhookSecret is empty; every webhook will be rejected");
app.UseSerilogRequestLogging();

// payment-service → sağlayıcı
app.MapPost("/internal/payments", (PaymentRequest request, IPaymentProvider provider, ILogger<Program> logger, CancellationToken ct) =>
    CallAsync(() => provider.SubmitAsync(request, ct), logger));
app.MapGet("/internal/payments/{paymentId:guid}", (Guid paymentId, IPaymentProvider provider, ILogger<Program> logger, CancellationToken ct) =>
    CallAsync(() => provider.GetAsync(paymentId, ct), logger));

// sağlayıcı → payment-service. payment-service hata verirse 502 döner; sağlayıcı webhook'u yeniden dener.
app.MapPost("/webhooks/mock", async (HttpRequest request, IPaymentProvider provider, IHttpClientFactory clients,
    ILogger<Program> logger, CancellationToken ct) =>
{
    using var reader = new StreamReader(request.Body);
    var result = provider.ReadWebhook(request.Headers, await reader.ReadToEndAsync(ct));
    if (result is null)
    {
        logger.LogWarning("Webhook rejected: signature or timestamp is invalid");
        return Results.Unauthorized();
    }

    try
    {
        var json = new JsonSerializerOptions(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
        using var response = await clients.CreateClient("payment-service")
            .PostAsJsonAsync($"/internal/payments/{result.PaymentId}/result", result, json, ct);
        response.EnsureSuccessStatusCode();
        return Results.Ok();
    }
    catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
    {
        logger.LogWarning(ex, "Webhook result could not be passed on for {PaymentId}", result.PaymentId);
        return Results.StatusCode(StatusCodes.Status502BadGateway);
    }
});

app.Run();

static async Task<IResult> CallAsync(Func<Task<PaymentResult>> call, Microsoft.Extensions.Logging.ILogger logger)
{
    try { return Results.Ok(await call()); }
    catch (ProviderUnavailableException ex)
    {
        logger.LogWarning(ex, "Provider is unavailable");
        return Results.Json(new { error = "provider_unavailable" }, statusCode: StatusCodes.Status502BadGateway);
    }
}
