using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace mock_provider.Bank;

// Zamanı gelen işlemleri sonuçlandırır ve webhook'larını yollar.
public class WebhookSender(BankEngine bank, SettingsStore settings, IHttpClientFactory httpClientFactory,
    IConfiguration configuration, ILogger<WebhookSender> logger) : BackgroundService
{
    // Karşı taraf hata dönerse gerçek sağlayıcılar gibi artan aralıkla yeniden denenir.
    private static readonly int[] RetrySeconds = [5, 30, 120, 600];
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly ConcurrentQueue<Delivery> _queue = new();
    private record Delivery(ChargeView Charge, DateTime SendAt, bool BadSignature, int Attempt);

    // force: kontrol sayfasındaki "yeniden yolla"; webhook ayarı ne olursa olsun doğru imzayla hemen gider.
    public void Schedule(ChargeView charge, bool force = false)
    {
        var s = settings.Current;
        var mode = force ? WebhookMode.Normal : s.WebhookMode;
        if (mode == WebhookMode.Never) return;
        var at = DateTime.UtcNow + (mode == WebhookMode.Delayed ? TimeSpan.FromSeconds(s.WebhookDelaySeconds) : TimeSpan.Zero);
        var delivery = new Delivery(charge, at, mode == WebhookMode.BadSignature, 0);
        _queue.Enqueue(delivery);
        if (mode == WebhookMode.Duplicate) _queue.Enqueue(delivery);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(500));
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                foreach (var charge in bank.CompleteDue(DateTime.UtcNow)) Schedule(charge);

                var due = new List<Delivery>();
                for (var i = _queue.Count; i > 0 && _queue.TryDequeue(out var d); i--)
                {
                    if (d.SendAt <= DateTime.UtcNow) due.Add(d);
                    else _queue.Enqueue(d);
                }
                // Birlikte gider: çift webhook gerçekten aynı anda ulaşsın.
                await Task.WhenAll(due.Select(d => SendAsync(d, stoppingToken)));
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }

    private async Task SendAsync(Delivery delivery, CancellationToken ct)
    {
        var body = JsonSerializer.Serialize(delivery.Charge, Json);
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        var secret = delivery.BadSignature ? "wrong-secret" : configuration["Webhook:Secret"] ?? "";
        var signature = Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{timestamp}.{body}")));

        using var request = new HttpRequestMessage(HttpMethod.Post, configuration["Webhook:Url"])
        {
            Content = new StringContent(body, Encoding.UTF8, "application/json"),
        };
        request.Headers.Add("X-Timestamp", timestamp);
        request.Headers.Add("X-Signature", signature);

        try
        {
            using var response = await httpClientFactory.CreateClient("webhook").SendAsync(request, ct);
            if (response.IsSuccessStatusCode) return;
            logger.LogWarning("Webhook answered {StatusCode} for {ChargeId}", (int)response.StatusCode, delivery.Charge.ChargeId);
            // İmza hatası yeniden denemeyle düzelmez.
            if (delivery.BadSignature) return;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Webhook could not be delivered for {ChargeId}", delivery.Charge.ChargeId);
        }

        if (delivery.Attempt < RetrySeconds.Length)
            _queue.Enqueue(delivery with { SendAt = DateTime.UtcNow.AddSeconds(RetrySeconds[delivery.Attempt]), Attempt = delivery.Attempt + 1 });
    }
}
