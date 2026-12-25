using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using payment_service.Clients;
using payment_service.Data;
using payment_service.Models;
using payment_service.Services;

namespace payment_service.Controllers;

public record FxQuoteRequest(string From, decimal Amount);
public record FxQuoteDto(Guid Id, string From, string To, decimal FromAmount, decimal ToAmount, decimal Rate, int ExpiresInSeconds);

// TL ↔ USD. Dış sistem olmadığı için event yok: çevirme tek DB işlemidir.
[ApiController]
[Route("api/payments/fx/quotes")]
public class FxController(PaymentDbContext db, Ledger ledger, MarketClient market, IConfiguration configuration,
    ILogger<FxController> logger) : ControllerBase
{
    private static readonly TimeSpan QuoteLifetime = TimeSpan.FromSeconds(30);
    private const decimal MaxAmount = 10_000_000;

    private string UserId => HttpContext.Items["UserId"]?.ToString()!;

    [HttpPost]
    public async Task<ActionResult<FxQuoteDto>> Create(FxQuoteRequest request, CancellationToken ct)
    {
        if (request.From is not (Ledger.Try or Ledger.Usd)
            || request.Amount is <= 0 or > MaxAmount || decimal.Round(request.Amount, 2) != request.Amount)
            return BadRequest(ApiErrors.Of("VALIDATION_ERROR", "Currency or amount is not valid"));

        decimal? mid;
        try { mid = await market.GetUsdTryAsync(ct); }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Exchange rate is unavailable");
            mid = null;
        }
        if (mid is not > 0)
            return StatusCode(StatusCodes.Status503ServiceUnavailable, ApiErrors.Of("RATE_UNAVAILABLE", "Exchange rate is unavailable"));

        // Makas: dolar alan biraz pahalı alır, satan biraz ucuz satar.
        var spread = configuration.GetValue("Fx:SpreadPercent", 0.5m) / 100;
        var buysUsd = request.From == Ledger.Try;
        var rate = decimal.Round(mid.Value * (buysUsd ? 1 + spread : 1 - spread), 6);
        var toAmount = decimal.Round(buysUsd ? request.Amount / rate : request.Amount * rate, 2, MidpointRounding.ToZero);
        if (toAmount <= 0) return BadRequest(ApiErrors.Of("VALIDATION_ERROR", "Amount is too small"));

        var quote = new FxQuote
        {
            Id = Guid.NewGuid(), UserId = UserId,
            FromCurrency = request.From, ToCurrency = buysUsd ? Ledger.Usd : Ledger.Try,
            FromAmount = request.Amount, ToAmount = toAmount, Rate = rate,
            ExpiresAt = DateTime.UtcNow + QuoteLifetime,
        };
        db.FxQuotes.Add(quote);
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(quote));
    }

    [HttpPost("{id:guid}/accept")]
    public async Task<ActionResult<FxQuoteDto>> Accept(Guid id, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Teklif bir kez kabul edilir; iki kez basılırsa yalnız ilki satırı değiştirir.
        var now = DateTime.UtcNow;
        var accepted = await db.FxQuotes.Where(q => q.Id == id && q.UserId == UserId && q.AcceptedAt == null && q.ExpiresAt > now)
            .ExecuteUpdateAsync(s => s.SetProperty(q => q.AcceptedAt, now), ct);
        var quote = await db.FxQuotes.AsNoTracking().SingleOrDefaultAsync(q => q.Id == id && q.UserId == UserId, ct);
        if (quote is null) return NotFound();
        if (accepted == 0)
            return quote.AcceptedAt is not null ? Ok(ToDto(quote)) : BadRequest(ApiErrors.Of("QUOTE_EXPIRED", "Quote has expired"));

        var posted = await ledger.PostAsync(EntryKind.Fx, quote.Id,
        [
            new(UserId, AccountKind.Available, quote.FromCurrency, -quote.FromAmount),
            new(Account.SystemOwner, AccountKind.FxPool, quote.FromCurrency, quote.FromAmount),
            new(Account.SystemOwner, AccountKind.FxPool, quote.ToCurrency, -quote.ToAmount),
            new(UserId, AccountKind.Available, quote.ToCurrency, quote.ToAmount),
        ], ct);
        // Commit edilmeyen işlem geri alınır: teklif de kabul edilmemiş kalır.
        if (!posted) return BadRequest(ApiErrors.Of("INSUFFICIENT_FUNDS", "Balance is not enough"));
        await tx.CommitAsync(ct);
        return Ok(ToDto(quote));
    }

    private static FxQuoteDto ToDto(FxQuote q) =>
        new(q.Id, q.FromCurrency, q.ToCurrency, q.FromAmount, q.ToAmount, q.Rate,
            // Kalan süre gönderilir: tarayıcının saati yanlış olsa da geri sayım doğru çalışır.
            Math.Max(0, (int)(q.ExpiresAt - DateTime.UtcNow).TotalSeconds));
}
