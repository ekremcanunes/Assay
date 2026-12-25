using System.Text.Json;
using System.Text.Json.Serialization;
using payment_service.Models;

namespace payment_service.Clients;

public enum GatewayStatus { Processing, Succeeded, Failed, NotFound }

public record GatewayResult(Guid PaymentId, GatewayStatus Status, string? ProviderReference, string? FailureReason, DateTime? ExpectedAt);

// payment-gateway istemcisi. Hata fırlatması "sonuç bilinmiyor" demektir, "başarısız" değil.
public class GatewayClient(HttpClient http)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    public async Task<GatewayResult> SubmitAsync(Payment p, CancellationToken ct)
    {
        using var response = await http.PostAsJsonAsync("/internal/payments",
            new { paymentId = p.Id, amount = p.Amount, currency = p.Currency, card = p.Card }, Json, ct);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<GatewayResult>(Json, ct))!;
    }

    public async Task<GatewayResult> GetAsync(Guid paymentId, CancellationToken ct) =>
        (await http.GetFromJsonAsync<GatewayResult>($"/internal/payments/{paymentId}", Json, ct))!;
}

// Kur kaynağı: market-service (Frankfurter)
public class MarketClient(HttpClient http)
{
    private record Price(string Symbol, decimal PriceInTry);

    public async Task<decimal?> GetUsdTryAsync(CancellationToken ct)
    {
        var prices = await http.GetFromJsonAsync<List<Price>>("/internal/prices?symbols=USD", ct);
        return prices?.FirstOrDefault(p => p.Symbol == "USD")?.PriceInTry;
    }
}
