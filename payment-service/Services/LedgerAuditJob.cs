using Microsoft.EntityFrameworkCore;
using payment_service.Data;

namespace payment_service.Services;

// Mutabakat: tutulan bakiye defter toplamına eşit mi, her hareket sıfırlanıyor mu? Fark bir kod hatasıdır.
public class LedgerAuditJob(IServiceScopeFactory scopeFactory, ILogger<LedgerAuditJob> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { await AuditAsync(stoppingToken); }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(ex, "Ledger audit failed; next run in 1 hour");
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }

    private async Task AuditAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PaymentDbContext>();
        var wrongBalances = await db.Accounts.CountAsync(a => a.Balance != null
            && a.Balance != (db.LedgerEntries.Where(e => e.AccountId == a.Id).Sum(e => (decimal?)e.Amount) ?? 0), ct);
        var unbalanced = await db.LedgerEntries
            .GroupBy(e => new { e.TransactionId, e.Account!.Currency })
            .CountAsync(g => g.Sum(e => e.Amount) != 0, ct);

        if (wrongBalances > 0 || unbalanced > 0)
            logger.LogError("Ledger mismatch: {WrongBalances} accounts, {Unbalanced} transactions", wrongBalances, unbalanced);
        else
            logger.LogInformation("Ledger audit passed");
    }
}
