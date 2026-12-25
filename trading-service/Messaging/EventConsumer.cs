using Microsoft.EntityFrameworkCore;
using trading_service.Common;
using trading_service.Data;
using StackExchange.Redis;

namespace trading_service.Messaging;

// Diğer servisin stream'ini sırayla okur. Event ancak DB işlemi bitince onaylanır (ack); çökerse yeniden okunur.
public class EventConsumer(IServiceScopeFactory scopeFactory, IConnectionMultiplexer redis, OutboxSignal outboxSignal,
    ILogger<EventConsumer> logger) : BackgroundService
{
    private const string Stream = "payment-events";
    private const string Group = "trading-service";
    private const string Consumer = "main";

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            while (true)
            {
                var wait = TimeSpan.FromSeconds(1);
                try
                {
                    await EnsureGroupAsync();
                    // Önce yarım kalanlar ("0"), sonra yeniler (">").
                    await ReadAsync("0", stoppingToken);
                    await ReadAsync(">", stoppingToken);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(ex, "Event consumer failed; retrying in 5 seconds");
                    wait = TimeSpan.FromSeconds(5);
                }
                await Task.Delay(wait, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }

    private async Task EnsureGroupAsync()
    {
        try { await redis.GetDatabase().StreamCreateConsumerGroupAsync(Stream, Group, "0", createStream: true); }
        catch (RedisServerException ex) when (ex.Message.StartsWith("BUSYGROUP")) { /* Grup zaten var */ }
    }

    private async Task ReadAsync(string position, CancellationToken ct)
    {
        while (true)
        {
            var entries = await redis.GetDatabase().StreamReadGroupAsync(Stream, Group, Consumer, position, 50);
            if (entries.Length == 0) return;
            foreach (var entry in entries)
            {
                // Stream kısaltılırken silinmiş kayıt boş gelir; yalnız onaylanır.
                if (!entry.IsNull && entry.Values.Length > 0) await HandleAsync(entry, ct);
                await redis.GetDatabase().StreamAcknowledgeAsync(Stream, Group, entry.Id);
            }
        }
    }

    private async Task HandleAsync(StreamEntry entry, CancellationToken ct)
    {
        var id = Guid.Parse(entry["id"].ToString());
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<TradingDbContext>();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // Inbox satırı ile işin kendisi aynı işlemde: ya ikisi de olur ya hiçbiri.
        var isNew = await db.Database.ExecuteSqlAsync(
            $"""INSERT INTO "Inbox" ("MessageId", "ReceivedAt") VALUES ({id}, now()) ON CONFLICT DO NOTHING""", ct);
        if (isNew == 0) return;

        await scope.ServiceProvider.GetRequiredService<EventHandlers>()
            .HandleAsync(entry["type"].ToString(), entry["payload"].ToString(), ct);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        outboxSignal.Set();
    }
}
