using Microsoft.EntityFrameworkCore;
using payment_service.Clients;
using payment_service.Common;
using payment_service.Data;
using payment_service.Models;

namespace payment_service.Services;

// Ödemeyi ilerletir. Sonuç iki yoldan gelir (webhook ve yoklama), ikisi de ApplyAsync'e girer; ilk gelen kazanır.
public class PaymentProcessor(PaymentDbContext db, Ledger ledger, GatewayClient gateway, ILogger<PaymentProcessor> logger)
{
    private const int FirstRetrySeconds = 5;
    private const int MaxRetrySeconds = 120;

    // Zamanı gelen ödemeleri işler; açık ödeme kaldıysa true döner.
    public async Task<bool> RunAsync(CancellationToken ct)
    {
        var due = await db.Payments.AsNoTracking()
            .Where(p => Payment.Open.Contains(p.Status) && p.NextAttemptAt <= DateTime.UtcNow)
            .OrderBy(p => p.NextAttemptAt).Take(20).ToListAsync(ct);

        var unreachable = 0;
        Exception? lastError = null;
        foreach (var payment in due)
        {
            // Sonraki deneme önceden yazılır: servis çağrı sırasında çökse de ödeme unutulmaz.
            var wait = Math.Min(FirstRetrySeconds * Math.Pow(2, Math.Min(payment.Attempts, 10)), MaxRetrySeconds);
            await db.Payments.Where(p => p.Id == payment.Id).ExecuteUpdateAsync(s => s
                .SetProperty(p => p.Attempts, p => p.Attempts + 1)
                .SetProperty(p => p.NextAttemptAt, DateTime.UtcNow.AddSeconds(wait)), ct);
            try
            {
                var result = payment.Status == PaymentStatus.Pending
                    ? await gateway.SubmitAsync(payment, ct)
                    : await gateway.GetAsync(payment.Id, ct);
                await ApplyAsync(result, ct);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            {
                unreachable++;
                lastError = ex;
            }
        }
        if (unreachable > 0)
            logger.LogWarning(lastError, "{Count} payments got no answer from the gateway and will be retried", unreachable);

        return await db.Payments.AnyAsync(p => Payment.Open.Contains(p.Status), ct);
    }

    public async Task ApplyAsync(GatewayResult result, CancellationToken ct)
    {
        switch (result.Status)
        {
            case GatewayStatus.Processing:
                // Yalnız ilk kabulde: webhook'un yazdığı son durumun üstüne yazılmaz.
                await db.Payments.Where(p => p.Id == result.PaymentId && (p.Status == PaymentStatus.Pending || p.Status == PaymentStatus.Review))
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.Status, PaymentStatus.Processing)
                        .SetProperty(p => p.ProviderReference, result.ProviderReference)
                        .SetProperty(p => p.ExpectedAt, result.ExpectedAt)
                        .SetProperty(p => p.Attempts, 0)
                        .SetProperty(p => p.NextAttemptAt, DateTime.UtcNow.AddSeconds(FirstRetrySeconds)), ct);
                break;
            case GatewayStatus.NotFound:
                if (await db.Payments.Where(p => p.Id == result.PaymentId && p.Status == PaymentStatus.Processing)
                        .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, PaymentStatus.Review), ct) == 1)
                    logger.LogError("Provider does not know payment {PaymentId}; it needs a review", result.PaymentId);
                break;
            case GatewayStatus.Failed:
                if (await CompleteAsync(result, PaymentStatus.Failed, ct))
                    logger.LogPaymentStatus(result.PaymentId, PaymentStatus.Failed, result.FailureReason);
                break;
            case GatewayStatus.Succeeded:
                await SucceedAsync(result, ct);
                break;
        }
    }

    // Durum ve defter aynı DB işleminde yazılır: "başarılı" görünen ödemenin parası mutlaka cüzdandadır.
    private async Task SucceedAsync(GatewayResult result, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        if (!await CompleteAsync(result, PaymentStatus.Succeeded, ct)) return;

        var p = await db.Payments.AsNoTracking().SingleAsync(x => x.Id == result.PaymentId, ct);
        await ledger.PostAsync(EntryKind.Deposit, p.Id,
        [
            new(Account.SystemOwner, AccountKind.ProviderClearing, p.Currency, -p.Amount),
            new(p.UserId, AccountKind.Available, p.Currency, p.Amount),
        ], ct);
        await tx.CommitAsync(ct);
        logger.LogPaymentStatus(result.PaymentId, PaymentStatus.Succeeded);
    }

    // Koşullu güncelleme: webhook iki kez gelse ya da yoklamayla çakışsa da ödeme bir kez kapanır.
    private async Task<bool> CompleteAsync(GatewayResult result, PaymentStatus status, CancellationToken ct)
    {
        var changed = await db.Payments.Where(p => p.Id == result.PaymentId && Payment.Open.Contains(p.Status))
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.Status, status)
                .SetProperty(p => p.ProviderReference, result.ProviderReference)
                .SetProperty(p => p.FailureReason, result.FailureReason)
                .SetProperty(p => p.CompletedAt, DateTime.UtcNow), ct);
        if (changed == 1) return true;

        var current = await db.Payments.Where(p => p.Id == result.PaymentId).Select(p => (PaymentStatus?)p.Status).SingleOrDefaultAsync(ct);
        if (current != status)
            logger.LogError("Provider result {Result} conflicts with payment {PaymentId} in status {Status}", status, result.PaymentId, current);
        return false;
    }
}
