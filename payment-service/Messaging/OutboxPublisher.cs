using Microsoft.EntityFrameworkCore;
using payment_service.Common;
using payment_service.Data;
using StackExchange.Redis;

namespace payment_service.Messaging;

// Outbox satırlarını sırayla Redis stream'ine yazar. Yazdıktan sonra çökerse aynı event yeniden gider; alıcı eler.
public class OutboxPublisher(IServiceScopeFactory scopeFactory, IConnectionMultiplexer redis, OutboxSignal signal,
    ILogger<OutboxPublisher> logger) : BackgroundService
{
    private const string Stream = "payment-events";
    private const int MaxStreamLength = 10_000;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var wait = TimeSpan.Zero;
        try
        {
            while (true)
            {
                await signal.WaitAsync(wait, stoppingToken);
                try
                {
                    // Dolu parti geldiyse arkası vardır, beklenmez.
                    wait = await PublishAsync(stoppingToken) ? TimeSpan.Zero : TimeSpan.FromSeconds(60);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(ex, "Outbox publish failed; retrying in 5 seconds");
                    wait = TimeSpan.FromSeconds(5);
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }

    private async Task<bool> PublishAsync(CancellationToken ct)
    {
        const int batch = 100;
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PaymentDbContext>();
        var messages = await db.Outbox.Where(m => m.SentAt == null).OrderBy(m => m.Sequence).Take(batch).ToListAsync(ct);
        foreach (var message in messages)
        {
            await redis.GetDatabase().StreamAddAsync(Stream,
                [new("id", message.MessageId.ToString()), new("type", message.Type), new("payload", message.Payload)],
                maxLength: MaxStreamLength, useApproximateMaxLength: true);
            message.SentAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        return messages.Count == batch;
    }
}
