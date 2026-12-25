using Microsoft.EntityFrameworkCore;
using payment_service.Data;
using payment_service.Models;

namespace payment_service.Services;

public record Line(string Owner, AccountKind Kind, string Currency, decimal Amount)
{
    public bool IsUser => Owner != Account.SystemOwner;
}

// Bakiyeyi değiştiren tek yer. Çağıran bir DB işlemi açmış olmalıdır: defter ile işin durumu birlikte yazılır.
public class Ledger(PaymentDbContext db)
{
    public const string Try = "TRY";
    public const string Usd = "USD";

    // Bakiye yetmezse false döner ve hiçbir şey yazmaz.
    public async Task<bool> PostAsync(EntryKind kind, Guid reference, IReadOnlyList<Line> lines, CancellationToken ct)
    {
        if (db.Database.CurrentTransaction is null) throw new InvalidOperationException("Ledger needs an open transaction");
        if (lines.GroupBy(l => l.Currency).Any(g => g.Sum(l => l.Amount) != 0))
            throw new InvalidOperationException("Ledger lines must sum to zero in every currency");
        // Tek kullanıcı çıkışı en başta yapılır; o olmazsa geri alınacak bir şey kalmaz.
        var debit = lines.SingleOrDefault(l => l.IsUser && l.Amount < 0);

        // Aynı kullanıcının para işlemleri sıraya girer; aksi halde iki işlem birbirini kilitleyebilir.
        foreach (var user in lines.Where(l => l.IsUser).Select(l => l.Owner).Distinct())
            await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(hashtextextended({user}, 0))", ct);

        if (debit is not null && !await ChangeBalanceAsync(debit, ct)) return false;

        var transaction = new LedgerTransaction { Id = Guid.NewGuid(), Kind = kind, Reference = reference };
        foreach (var line in lines)
        {
            var accountId = await EnsureAccountAsync(line, ct);
            if (line.IsUser && line != debit) await ChangeBalanceAsync(line, ct);
            transaction.Entries.Add(new LedgerEntry { AccountId = accountId, Amount = line.Amount });
        }
        db.LedgerTransactions.Add(transaction);
        await db.SaveChangesAsync(ct);
        return true;
    }

    private async Task<bool> ChangeBalanceAsync(Line line, CancellationToken ct) =>
        await db.Accounts
            .Where(a => a.Owner == line.Owner && a.Kind == line.Kind && a.Currency == line.Currency && a.Balance + line.Amount >= 0)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.Balance, a => a.Balance + line.Amount), ct) == 1;

    private async Task<Guid> EnsureAccountAsync(Line line, CancellationToken ct)
    {
        var kind = line.Kind.ToString();
        decimal? opening = line.IsUser ? 0m : null;
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO "Accounts" ("Id", "Owner", "Kind", "Currency", "Balance")
            VALUES ({Guid.NewGuid()}, {line.Owner}, {kind}, {line.Currency}, {opening}::numeric)
            ON CONFLICT ("Owner", "Kind", "Currency") DO NOTHING
            """, ct);
        return await db.Accounts.Where(a => a.Owner == line.Owner && a.Kind == line.Kind && a.Currency == line.Currency)
            .Select(a => a.Id).SingleAsync(ct);
    }
}
