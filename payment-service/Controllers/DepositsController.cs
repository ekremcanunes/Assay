using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using payment_service.Data;
using payment_service.Models;
using payment_service.Services;

namespace payment_service.Controllers;

public record DepositRequest(decimal Amount, string Card);
public record DepositDto(Guid Id, decimal Amount, string Currency, PaymentStatus Status, string? FailureReason,
    DateTime CreatedAt, DateTime? ExpectedAt, DateTime? CompletedAt);

// Para yükleme. İstek yalnız kaydedilir; sağlayıcıyla PaymentWorker konuşur.
[ApiController]
[Route("api/payments/deposits")]
public class DepositsController(PaymentDbContext db, PaymentSignal signal) : ControllerBase
{
    private const decimal MinAmount = 10;
    private const decimal MaxAmount = 100_000;
    private const int MaxOpen = 5;
    // Sahte bankanın test kartları. Gerçek kart numarası hiçbir yerde istenmez.
    private static readonly string[] Cards = ["auto", "approved", "insufficient_funds", "limit_exceeded", "silent"];

    private string UserId => HttpContext.Items["UserId"]?.ToString()!;

    [HttpGet]
    public async Task<List<DepositDto>> GetAll(CancellationToken ct) =>
        (await db.Payments.AsNoTracking().Where(p => p.UserId == UserId)
            .OrderByDescending(p => p.CreatedAt).Take(20).ToListAsync(ct)).Select(ToDto).ToList();

    [HttpPost]
    public async Task<ActionResult<DepositDto>> Create(DepositRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? key, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(key) || key.Length > 64)
            return BadRequest(ApiErrors.Of("IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header is required"));
        if (request.Amount is < MinAmount or > MaxAmount || decimal.Round(request.Amount, 2) != request.Amount)
            return BadRequest(ApiErrors.Of("DEPOSIT_AMOUNT", "Amount is out of range",
                new { min = MinAmount.ToString("0"), max = MaxAmount.ToString("0") }));
        if (!Cards.Contains(request.Card))
            return BadRequest(ApiErrors.Of("VALIDATION_ERROR", "Unknown test card"));

        if (await FindAsync(key, ct) is { } existing) return Ok(ToDto(existing));
        if (await db.Payments.CountAsync(p => p.UserId == UserId && Payment.Open.Contains(p.Status), ct) >= MaxOpen)
            return BadRequest(ApiErrors.Of("DEPOSIT_LIMIT", "Too many open deposits", new { max = MaxOpen.ToString() }));

        var payment = new Payment
        {
            Id = Guid.NewGuid(), UserId = UserId, IdempotencyKey = key,
            Amount = request.Amount, Currency = Ledger.Try, Card = request.Card,
        };
        db.Payments.Add(payment);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Aynı anahtarla aynı anda gelen iki istek: tekil dizin ikincisini durdurur, ona ilk kayıt döner.
            db.ChangeTracker.Clear();
            if (await FindAsync(key, ct) is not { } winner) throw;
            return Ok(ToDto(winner));
        }
        signal.Set();
        return Ok(ToDto(payment));
    }

    private Task<Payment?> FindAsync(string key, CancellationToken ct) =>
        db.Payments.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == UserId && p.IdempotencyKey == key, ct);

    private static DepositDto ToDto(Payment p) =>
        new(p.Id, p.Amount, p.Currency, p.Status, p.FailureReason, p.CreatedAt, p.ExpectedAt, p.CompletedAt);
}
