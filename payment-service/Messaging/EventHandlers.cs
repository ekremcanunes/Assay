using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using payment_service.Data;
using payment_service.Models;
using payment_service.Services;

namespace payment_service.Messaging;

// Portföy emirlerinin para istekleri. EventConsumer'ın açtığı DB işleminde çalışır.
public class EventHandlers(PaymentDbContext db, Ledger ledger, ILogger<EventHandlers> logger)
{
    public Task HandleAsync(string type, string payload, CancellationToken ct) => type switch
    {
        nameof(FundsRequested) => ReserveAsync(Read<FundsRequested>(payload), ct),
        nameof(BuySettled) => SettleAsync(Read<BuySettled>(payload), ct),
        nameof(FundsReleased) => ReleaseAsync(Read<FundsReleased>(payload), ct),
        nameof(SaleSettled) => PaySaleAsync(Read<SaleSettled>(payload), ct),
        _ => Ignore(type),
    };

    private async Task ReserveAsync(FundsRequested e, CancellationToken ct)
    {
        var reserved = await ledger.PostAsync(EntryKind.Hold, e.OrderId,
        [
            new(e.UserId, AccountKind.Available, e.Currency, -e.Amount),
            new(e.UserId, AccountKind.Held, e.Currency, e.Amount),
        ], ct);
        if (reserved)
            db.Holds.Add(new Hold { OrderId = e.OrderId, UserId = e.UserId, Currency = e.Currency, Amount = e.Amount });
        db.Outbox.Add(reserved
            ? OutboxMessage.From(new FundsReserved(e.OrderId))
            : OutboxMessage.From(new FundsRejected(e.OrderId, "insufficient_funds")));
    }

    private async Task SettleAsync(BuySettled e, CancellationToken ct)
    {
        var hold = await TakeHoldAsync(e.OrderId, HoldStatus.Settled, ct);
        var lines = new List<Line>
        {
            new(hold.UserId, AccountKind.Held, hold.Currency, -hold.Amount),
            new(Account.SystemOwner, AccountKind.Market, hold.Currency, e.Cost),
        };
        if (hold.Amount > e.Cost) lines.Add(new(hold.UserId, AccountKind.Available, hold.Currency, hold.Amount - e.Cost));
        await PostOrFailAsync(EntryKind.BuySettled, e.OrderId, lines, ct);
    }

    private async Task ReleaseAsync(FundsReleased e, CancellationToken ct)
    {
        var hold = await TakeHoldAsync(e.OrderId, HoldStatus.Released, ct);
        await PostOrFailAsync(EntryKind.HoldReleased, e.OrderId,
        [
            new(hold.UserId, AccountKind.Held, hold.Currency, -hold.Amount),
            new(hold.UserId, AccountKind.Available, hold.Currency, hold.Amount),
        ], ct);
    }

    private Task PaySaleAsync(SaleSettled e, CancellationToken ct) =>
        PostOrFailAsync(EntryKind.Sale, e.OrderId,
        [
            new(Account.SystemOwner, AccountKind.Market, e.Currency, -e.Proceeds),
            new(e.UserId, AccountKind.Available, e.Currency, e.Proceeds),
        ], ct);

    private async Task<Hold> TakeHoldAsync(Guid orderId, HoldStatus next, CancellationToken ct)
    {
        var hold = await db.Holds.SingleAsync(h => h.OrderId == orderId && h.Status == HoldStatus.Active, ct);
        hold.Status = next;
        return hold;
    }

    private async Task PostOrFailAsync(EntryKind kind, Guid orderId, IReadOnlyList<Line> lines, CancellationToken ct)
    {
        if (!await ledger.PostAsync(kind, orderId, lines, ct))
            throw new InvalidOperationException($"Held balance is missing for order {orderId}");
    }

    private Task Ignore(string type)
    {
        logger.LogWarning("Unknown event {EventType} skipped", type);
        return Task.CompletedTask;
    }

    private static T Read<T>(string payload) => JsonSerializer.Deserialize<T>(payload, EventJson.Options)!;
}
