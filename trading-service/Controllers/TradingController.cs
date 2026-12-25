using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using trading_service.Clients;
using trading_service.Data;
using trading_service.Models;
using trading_service.Services;

namespace trading_service.Controllers;

public record OrderRequest(string Symbol, OrderSide Side, int Quantity);
public record OrderDto(Guid Id, string Symbol, OrderSide Side, int Quantity, OrderStatus Status, string? Reason,
    decimal ReservedAmount, decimal? Price, decimal? Commission, decimal? RealizedProfit, DateTime CreatedAt, DateTime? CompletedAt,
    // Emrin gerçekleşebileceği en erken an; borsa o sırada kapalıysa sonraki seansı bekler.
    DateTime EarliestFillAt);
// Price null: fiyat şu an alınamadı.
public record PositionDto(string Symbol, int Quantity, int LockedQuantity, decimal AverageCost, decimal? Price, decimal? PreviousClose);
public record SummaryDto(decimal RealizedProfit, decimal Commission);
public record PreviewDto(string Symbol, decimal Price, decimal Commission, decimal ReservedAmount, int PriceDelayMinutes, bool SessionOpen);

[ApiController]
[Route("api/trading")]
public class TradingController(TradingDbContext db, OrderService orders, MarketClient market, TradingRules rules,
    ILogger<TradingController> logger) : ControllerBase
{
    private const int MaxQuantity = 1_000_000;
    private const int MaxActive = 50;

    private string UserId => HttpContext.Items["UserId"]?.ToString()!;

    [HttpGet("positions")]
    public async Task<List<PositionDto>> Positions(CancellationToken ct)
    {
        var positions = await db.Positions.AsNoTracking().Where(p => p.UserId == UserId).OrderBy(p => p.Symbol).ToListAsync(ct);
        var prices = await PricesAsync(positions.Select(p => p.Symbol), ct);
        return positions.Select(p => new PositionDto(p.Symbol, p.Quantity, p.LockedQuantity, p.AverageCost,
            prices.GetValueOrDefault(p.Symbol)?.PriceInTry, prices.GetValueOrDefault(p.Symbol)?.PreviousClose)).ToList();
    }

    // Gerçekleşen bütün emirlerin toplamı (emir listesi yalnız son 100 emri döner)
    [HttpGet("summary")]
    public async Task<SummaryDto> Summary(CancellationToken ct)
    {
        var filled = db.Orders.Where(o => o.UserId == UserId && o.Status == OrderStatus.Filled);
        return new SummaryDto(await filled.SumAsync(o => o.RealizedProfit ?? 0, ct), await filled.SumAsync(o => o.Commission ?? 0, ct));
    }

    [HttpGet("orders")]
    public async Task<List<OrderDto>> Orders(CancellationToken ct) =>
        (await db.Orders.AsNoTracking().Where(o => o.UserId == UserId)
            .OrderByDescending(o => o.CreatedAt).Take(100).ToListAsync(ct)).Select(ToDto).ToList();

    // Emir ekranındaki tahmin; emir vermez.
    [HttpGet("preview")]
    public async Task<ActionResult<PreviewDto>> Preview([FromQuery] string symbol, [FromQuery] int quantity, CancellationToken ct)
    {
        if (quantity is < 1 or > MaxQuantity) return BadRequest(ApiErrors.Of("VALIDATION_ERROR", "Quantity is out of range"));
        symbol = symbol.Trim().ToUpperInvariant();
        if ((await PricesAsync([symbol], ct)).GetValueOrDefault(symbol) is not { } price) return PriceUnavailable();
        return Ok(new PreviewDto(symbol, price.PriceInTry, rules.Commission(price.PriceInTry * quantity),
            rules.Reserve(price.PriceInTry, quantity), (int)rules.PriceDelay.TotalMinutes, rules.SessionOpenAt(DateTime.UtcNow + rules.PriceDelay)));
    }

    [HttpPost("orders")]
    public async Task<ActionResult<OrderDto>> Place(OrderRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? key, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(key) || key.Length > 64)
            return BadRequest(ApiErrors.Of("IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header is required"));
        if (request.Quantity is < 1 or > MaxQuantity || string.IsNullOrWhiteSpace(request.Symbol))
            return BadRequest(ApiErrors.Of("VALIDATION_ERROR", "Symbol or quantity is not valid"));

        if (await FindAsync(key, ct) is { } existing) return Ok(ToDto(existing));
        if (await db.Orders.CountAsync(o => o.UserId == UserId && Order.Active.Contains(o.Status), ct) >= MaxActive)
            return BadRequest(ApiErrors.Of("ORDER_LIMIT", "Too many open orders", new { max = MaxActive.ToString() }));

        var symbol = request.Symbol.Trim().ToUpperInvariant();
        if ((await PricesAsync([symbol], ct)).GetValueOrDefault(symbol) is not { } price) return PriceUnavailable();

        var order = new Order
        {
            Id = Guid.NewGuid(), UserId = UserId, IdempotencyKey = key,
            Symbol = symbol, Side = request.Side, Quantity = request.Quantity,
        };
        try
        {
            if (order.Side == OrderSide.Buy) await orders.PlaceBuyAsync(order, price.PriceInTry, ct);
            else if (!await orders.PlaceSellAsync(order, ct))
                return BadRequest(ApiErrors.Of("INSUFFICIENT_SHARES", "Not enough shares"));
        }
        catch (DbUpdateException)
        {
            // Aynı anahtarla aynı anda gelen iki istek: ikincisi geri alınır, ona ilk emir döner.
            db.ChangeTracker.Clear();
            if (await FindAsync(key, ct) is not { } winner) throw;
            return Ok(ToDto(winner));
        }
        return Ok(ToDto(order));
    }

    [HttpPost("orders/{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken ct)
    {
        var order = await db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.Id == id && o.UserId == UserId, ct);
        if (order is null) return NotFound();
        return await orders.CancelAsync(order, "user", ct)
            ? NoContent()
            : Conflict(ApiErrors.Of("ORDER_NOT_CANCELLABLE", "Order can no longer be cancelled"));
    }

    private async Task<Dictionary<string, StockPrice>> PricesAsync(IEnumerable<string> symbols, CancellationToken ct)
    {
        try { return await market.GetBistPricesAsync(symbols, ct); }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Prices are unavailable");
            return [];
        }
    }

    private ObjectResult PriceUnavailable() =>
        StatusCode(StatusCodes.Status503ServiceUnavailable, ApiErrors.Of("PRICE_UNAVAILABLE", "Current price is unavailable"));

    private Task<Order?> FindAsync(string key, CancellationToken ct) =>
        db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.UserId == UserId && o.IdempotencyKey == key, ct);

    private OrderDto ToDto(Order o) => new(o.Id, o.Symbol, o.Side, o.Quantity, o.Status, o.Reason,
        o.ReservedAmount, o.Price, o.Commission, o.RealizedProfit, o.CreatedAt, o.CompletedAt,
        rules.EarliestFillAt(o.CreatedAt));
}
