using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using trading_service.Common;
using trading_service.Data;
using trading_service.Models;

namespace trading_service.Messaging;

// payment-service'in para cevabı. EventConsumer'ın açtığı DB işleminde çalışır.
public class EventHandlers(TradingDbContext db, ILogger<EventHandlers> logger)
{
    public Task HandleAsync(string type, string payload, CancellationToken ct)
    {
        switch (type)
        {
            case nameof(FundsReserved):
                return MoveAsync(Read<FundsReserved>(payload).OrderId, OrderStatus.Open, null, null, ct);
            case nameof(FundsRejected):
                var rejected = Read<FundsRejected>(payload);
                return MoveAsync(rejected.OrderId, OrderStatus.Rejected, rejected.Reason, DateTime.UtcNow, ct);
            default:
                logger.LogWarning("Unknown event {EventType} skipped", type);
                return Task.CompletedTask;
        }
    }

    private async Task MoveAsync(Guid orderId, OrderStatus status, string? reason, DateTime? completedAt, CancellationToken ct)
    {
        var moved = await db.Orders.Where(o => o.Id == orderId && o.Status == OrderStatus.AwaitingFunds)
            .ExecuteUpdateAsync(s => s
                .SetProperty(o => o.Status, status)
                .SetProperty(o => o.Reason, reason)
                .SetProperty(o => o.CompletedAt, completedAt), ct);
        if (moved == 1) logger.LogOrderStatus(orderId, status, reason);
    }

    private static T Read<T>(string payload) => JsonSerializer.Deserialize<T>(payload, EventJson.Options)!;
}
