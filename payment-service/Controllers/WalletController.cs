using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using payment_service.Data;
using payment_service.Models;
using payment_service.Services;

namespace payment_service.Controllers;

public record BalanceDto(string Currency, decimal Available, decimal Held);
public record MovementDto(Guid Id, EntryKind Kind, DateTime CreatedAt, List<MovementAmount> Amounts);
public record MovementAmount(string Currency, decimal Amount);
public record FundingDto(decimal NetIn);

[ApiController]
[Route("api/payments/wallet")]
public class WalletController(PaymentDbContext db) : ControllerBase
{
    private const int MovementCount = 50;
    private string UserId => HttpContext.Items["UserId"]?.ToString()!;

    [HttpGet]
    public async Task<List<BalanceDto>> Get(CancellationToken ct)
    {
        var accounts = await db.Accounts.AsNoTracking().Where(a => a.Owner == UserId).ToListAsync(ct);
        decimal Of(AccountKind kind, string currency) =>
            accounts.FirstOrDefault(a => a.Kind == kind && a.Currency == currency)?.Balance ?? 0;
        return new[] { Ledger.Try, Ledger.Usd }
            .Select(c => new BalanceDto(c, Of(AccountKind.Available, c), Of(AccountKind.Held, c))).ToList();
    }

    // Cüzdana giren net TL: yüklemelerin ve döviz çevirmelerinin TL hesabındaki toplamı.
    // Sanal borsanın başlangıç parasıdır; hesap değeri eksi bu tutar, açık ve gerçekleşen kâr/zararın toplamıdır.
    [HttpGet("funding")]
    public async Task<FundingDto> Funding(CancellationToken ct) =>
        new(await db.LedgerEntries.AsNoTracking()
            .Where(e => e.Account!.Owner == UserId && e.Account.Kind == AccountKind.Available && e.Account.Currency == Ledger.Try
                && (e.Transaction!.Kind == EntryKind.Deposit || e.Transaction.Kind == EntryKind.Fx))
            .SumAsync(e => e.Amount, ct));

    // Kullanılabilir bakiyeyi değiştiren hareketler, yeniden eskiye
    [HttpGet("movements")]
    public Task<List<MovementDto>> Movements(CancellationToken ct) =>
        db.LedgerTransactions.AsNoTracking()
            .Where(t => t.Entries.Any(e => e.Account!.Owner == UserId && e.Account.Kind == AccountKind.Available))
            .OrderByDescending(t => t.CreatedAt).Take(MovementCount)
            .Select(t => new MovementDto(t.Id, t.Kind, t.CreatedAt, t.Entries
                .Where(e => e.Account!.Owner == UserId && e.Account.Kind == AccountKind.Available)
                .Select(e => new MovementAmount(e.Account!.Currency, e.Amount)).ToList()))
            .ToListAsync(ct);
}
