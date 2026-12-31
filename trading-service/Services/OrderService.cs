using Microsoft.EntityFrameworkCore;
using trading_service.Common;
using trading_service.Data;
using trading_service.Messaging;
using trading_service.Models;

namespace trading_service.Services;

// Emrin durumunu değiştiren tek yer. Para payment-service'tedir; buradan yalnız event gider.
public class OrderService(TradingDbContext db, TradingRules rules, OutboxSignal outboxSignal, ILogger<OrderService> logger)
{
    private const string Currency = "TRY";

    public async Task PlaceBuyAsync(Order order, decimal lastPrice, CancellationToken ct)
    {
        order.Status = OrderStatus.AwaitingFunds;
        order.ReservedAmount = rules.Reserve(lastPrice, order.Quantity);
        db.Orders.Add(order);
        db.Outbox.Add(OutboxMessage.From(new FundsRequested(order.Id, order.UserId, Currency, order.ReservedAmount)));
        await db.SaveChangesAsync(ct);
        outboxSignal.Set();
        logger.LogOrderStatus(order.Id, OrderStatus.AwaitingFunds);
    }

    // Satışta para beklenmez; adet kilitlenir. Yeterli adet yoksa false.
    public async Task<bool> PlaceSellAsync(Order order, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var locked = await db.Positions
            .Where(p => p.UserId == order.UserId && p.Symbol == order.Symbol && p.Quantity - p.LockedQuantity >= order.Quantity)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.LockedQuantity, p => p.LockedQuantity + order.Quantity), ct);
        if (locked == 0) return false;
        order.Status = OrderStatus.Open;
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        logger.LogOrderStatus(order.Id, OrderStatus.Open);
        return true;
    }

    // Emir bu arada gerçekleştiyse false.
    public async Task<bool> CancelAsync(Order order, string reason, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        if (!await CloseAsync(order.Id, OrderStatus.Cancelled, reason, ct)) return false;
        if (order.Side == OrderSide.Buy)
        {
            db.Outbox.Add(OutboxMessage.From(new FundsReleased(order.Id)));
            await db.SaveChangesAsync(ct);
        }
        else
        {
            await db.Positions.Where(p => p.UserId == order.UserId && p.Symbol == order.Symbol)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.LockedQuantity, p => p.LockedQuantity - order.Quantity), ct);
        }
        await tx.CommitAsync(ct);
        outboxSignal.Set();
        logger.LogOrderStatus(order.Id, OrderStatus.Cancelled, reason);
        return true;
    }

    public async Task FillAsync(Order order, decimal price, CancellationToken ct)
    {
        var gross = decimal.Round(price * order.Quantity, 2, MidpointRounding.AwayFromZero);
        var commission = rules.Commission(gross);
        if (order.Side == OrderSide.Buy && gross + commission > order.ReservedAmount)
        {
            await CancelAsync(order, "price_moved", ct);
            return;
        }

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Aynı kullanıcının pozisyon değişiklikleri sıraya girer (ortalama maliyet okunup yazılır).
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(hashtextextended({order.UserId}, 0))", ct);
        if (!await CloseAsync(order.Id, OrderStatus.Filled, null, ct)) return;

        var position = await db.Positions.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == order.UserId && p.Symbol == order.Symbol, ct);
        decimal? profit = null;
        if (order.Side == OrderSide.Buy)
        {
            var cost = gross + commission;
            await AddToPositionAsync(order, position, cost, ct);
            db.Outbox.Add(OutboxMessage.From(new BuySettled(order.Id, cost)));
        }
        else
        {
            var proceeds = gross - commission;
            profit = decimal.Round(proceeds - position!.AverageCost * order.Quantity, 2);
            await TakeFromPositionAsync(order, position, ct);
            db.Outbox.Add(OutboxMessage.From(new SaleSettled(order.Id, order.UserId, Currency, proceeds)));
        }
        await db.Orders.Where(o => o.Id == order.Id).ExecuteUpdateAsync(s => s
            .SetProperty(o => o.Price, price)
            .SetProperty(o => o.Commission, commission)
            .SetProperty(o => o.RealizedProfit, profit), ct);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        outboxSignal.Set();
        logger.LogOrderStatus(order.Id, OrderStatus.Filled);
    }

    private async Task AddToPositionAsync(Order order, Position? position, decimal cost, CancellationToken ct)
    {
        if (position is null)
        {
            db.Positions.Add(new Position
            {
                Id = Guid.NewGuid(), UserId = order.UserId, Symbol = order.Symbol,
                Quantity = order.Quantity, AverageCost = cost / order.Quantity,
            });
            return;
        }
        var quantity = position.Quantity + order.Quantity;
        var average = (position.AverageCost * position.Quantity + cost) / quantity;
        await db.Positions.Where(p => p.Id == position.Id).ExecuteUpdateAsync(s => s
            .SetProperty(p => p.Quantity, quantity)
            .SetProperty(p => p.AverageCost, average), ct);
    }

    private async Task TakeFromPositionAsync(Order order, Position position, CancellationToken ct)
    {
        await db.Positions.Where(p => p.Id == position.Id).ExecuteUpdateAsync(s => s
            .SetProperty(p => p.Quantity, p => p.Quantity - order.Quantity)
            .SetProperty(p => p.LockedQuantity, p => p.LockedQuantity - order.Quantity), ct);
        await db.Positions.Where(p => p.Id == position.Id && p.Quantity == 0).ExecuteDeleteAsync(ct);
    }

    // Koşullu güncelleme: iptal ile gerçekleşme aynı ana denk gelirse yalnız biri olur.
    private async Task<bool> CloseAsync(Guid id, OrderStatus status, string? reason, CancellationToken ct) =>
        await db.Orders.Where(o => o.Id == id && o.Status == OrderStatus.Open)
            .ExecuteUpdateAsync(s => s
                .SetProperty(o => o.Status, status)
                .SetProperty(o => o.Reason, reason)
                .SetProperty(o => o.CompletedAt, DateTime.UtcNow), ct) == 1;
}
