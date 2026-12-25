using System.Text.Json.Serialization;
using mock_provider.Bank;
using mock_provider.Common;
using Serilog;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
builder.WebHost.UseUrls(builder.Configuration["ASPNETCORE_URLS"] ?? "http://0.0.0.0:5010");

builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddHttpClient("webhook", c => c.Timeout = TimeSpan.FromSeconds(15));
builder.Services.AddSingleton<SettingsStore>();
builder.Services.AddSingleton<BankEngine>();
builder.Services.AddSingleton<WebhookSender>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<WebhookSender>());

var app = builder.Build();
app.UseSerilogRequestLogging();
app.UseDefaultFiles();
app.UseStaticFiles();

// --- Sağlayıcı API'si: payment-gateway burayı çağırır. Arıza ayarları yalnız burada etkilidir. ---
app.MapPost("/v1/charges", async (ChargeRequest request, BankEngine bank, SettingsStore store, CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.MerchantReference) || request.AmountMinor <= 0)
        return Results.BadRequest(new { error = "invalid_request" });
    var fault = CurrentFault(store);
    if (fault == ApiFault.Timeout) bank.Receive(request);
    return await FaultResultAsync(fault, ct) ?? Results.Ok(bank.Receive(request));
});

app.MapGet("/v1/charges/{reference}", async (string reference, BankEngine bank, SettingsStore store, CancellationToken ct) =>
    await FaultResultAsync(CurrentFault(store), ct)
    ?? (bank.Find(reference) is { } charge ? Results.Ok(charge) : Results.NotFound(new { error = "charge_not_found" })));

// --- Kontrol sayfasının API'si ---
app.MapGet("/admin/settings", (SettingsStore store) => store.Current);
app.MapPut("/admin/settings", (BankSettings settings, SettingsStore store, ILogger<Program> logger) =>
{
    if (settings.Validate() is { } error) return Results.BadRequest(new { error });
    store.Save(settings);
    logger.LogInformation("Bank settings changed: {@Settings}", settings);
    return Results.Ok(settings);
});
app.MapGet("/admin/scenarios", () => Scenarios.All);
app.MapGet("/admin/charges", (BankEngine bank) => bank.Recent(50));
app.MapPost("/admin/charges/{reference}/{decision}", (string reference, string decision, BankEngine bank, WebhookSender webhooks) =>
{
    if (decision is not ("approve" or "decline")) return Results.NotFound();
    if (bank.Force(reference, decision == "approve") is not { } charge) return Results.Conflict(new { error = "İşlem bulunamadı ya da zaten sonuçlandı." });
    webhooks.Schedule(charge);
    return Results.Ok(charge);
});
app.MapPost("/admin/charges/{reference}/webhook", (string reference, BankEngine bank, WebhookSender webhooks) =>
{
    if (bank.Find(reference) is not { Status: not ChargeStatus.Received } charge)
        return Results.Conflict(new { error = "Sonuçlanmamış işlemin webhook'u olmaz." });
    webhooks.Schedule(charge, force: true);
    return Results.Accepted();
});

app.Run();

static ApiFault CurrentFault(SettingsStore store)
{
    var s = store.Current;
    return s.ApiFault != ApiFault.None && Random.Shared.Next(100) < s.ApiFaultPercent ? s.ApiFault : ApiFault.None;
}

static async Task<IResult?> FaultResultAsync(ApiFault fault, CancellationToken ct)
{
    switch (fault)
    {
        case ApiFault.Error500: return Results.Json(new { error = "internal_error" }, statusCode: 500);
        case ApiFault.Maintenance503: return Results.Json(new { error = "maintenance" }, statusCode: 503);
        case ApiFault.Timeout:
            // Gateway'in bekleme süresinden (10 sn) uzun: karşı taraf cevabı hiç göremez.
            try { await Task.Delay(TimeSpan.FromSeconds(30), ct); } catch (OperationCanceledException) { }
            return Results.StatusCode(504);
        default: return null;
    }
}
