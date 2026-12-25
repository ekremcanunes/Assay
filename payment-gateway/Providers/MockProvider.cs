using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace payment_gateway.Providers;

// mock-provider çeviricisi: tutarı kuruşa, cevap kodunu ortak nedene çevirir.
public class MockProvider(HttpClient http, IConfiguration configuration) : IPaymentProvider
{
    // Eski bir webhook'un yeniden oynatılmasını (replay) engeller.
    private static readonly TimeSpan MaxWebhookAge = TimeSpan.FromMinutes(5);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private record Charge(string ChargeId, string MerchantReference, string Status, string? Code, DateTime? DueAt);

    public async Task<PaymentResult> SubmitAsync(PaymentRequest request, CancellationToken ct)
    {
        using var response = await SendAsync(() => http.PostAsJsonAsync("/v1/charges", new
        {
            merchantReference = request.PaymentId.ToString(),
            amountMinor = (long)(request.Amount * 100),
            currency = request.Currency,
            cardToken = request.Card,
        }, ct), ct);
        return ToResult((await response.Content.ReadFromJsonAsync<Charge>(Json, ct))!);
    }

    public async Task<PaymentResult> GetAsync(Guid paymentId, CancellationToken ct)
    {
        using var response = await SendAsync(() => http.GetAsync($"/v1/charges/{paymentId}", ct), ct);
        return response.StatusCode == HttpStatusCode.NotFound
            ? new PaymentResult(paymentId, PaymentStatus.NotFound)
            : ToResult((await response.Content.ReadFromJsonAsync<Charge>(Json, ct))!);
    }

    public PaymentResult? ReadWebhook(IHeaderDictionary headers, string body)
    {
        var timestamp = headers["X-Timestamp"].ToString();
        if (!long.TryParse(timestamp, out var seconds)
            || Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - seconds) > MaxWebhookAge.TotalSeconds) return null;

        var secret = configuration["MockProvider:WebhookSecret"];
        if (string.IsNullOrEmpty(secret)) return null;
        var expected = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{timestamp}.{body}"));
        byte[] actual;
        try { actual = Convert.FromHexString(headers["X-Signature"].ToString()); }
        catch (FormatException) { return null; }
        // Sabit süreli karşılaştırma: cevap süresinden imza tahmin edilemez.
        return CryptographicOperations.FixedTimeEquals(expected, actual) ? ToResult(JsonSerializer.Deserialize<Charge>(body, Json)!) : null;
    }

    private static async Task<HttpResponseMessage> SendAsync(Func<Task<HttpResponseMessage>> send, CancellationToken ct)
    {
        HttpResponseMessage response;
        try { response = await send(); }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            throw new ProviderUnavailableException("Provider did not answer", ex);
        }
        if (response.IsSuccessStatusCode || response.StatusCode == HttpStatusCode.NotFound) return response;
        var status = (int)response.StatusCode;
        response.Dispose();
        throw new ProviderUnavailableException($"Provider answered {status}");
    }

    private static PaymentResult ToResult(Charge c)
    {
        var id = Guid.Parse(c.MerchantReference);
        return c.Status switch
        {
            "Approved" => new(id, PaymentStatus.Succeeded, c.ChargeId),
            "Declined" => new(id, PaymentStatus.Failed, c.ChargeId, c.Code switch
            {
                "51" => "insufficient_funds",
                "61" => "limit_exceeded",
                "59" => "suspected_fraud",
                _ => "declined",
            }),
            _ => new(id, PaymentStatus.Processing, c.ChargeId, ExpectedAt: c.DueAt),
        };
    }
}
