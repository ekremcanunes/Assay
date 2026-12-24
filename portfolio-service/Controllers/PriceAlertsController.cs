using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.DTOs;
using portfolio_service.Models;

namespace portfolio_service.Controllers;

// Fiyat alarmları. Kontrolü ve e-postayı PriceAlertJob yapar.
[ApiController]
[Route("api/alerts")]
public class PriceAlertsController(AppDbContext db, IMarketServiceClient marketClient,
    ILogger<PriceAlertsController> logger) : ControllerBase
{
    // Her bekleyen alarm düzenli fiyat isteği demektir; Yahoo'ya giden yük sınırlı kalsın.
    private const int MaxActive = 20;
    // TargetPrice sütunu numeric(18,8): tam kısım en çok 10 hane.
    private const decimal MaxPrice = 9_999_999_999m;
    private static readonly string[] StockMarkets = ["BIST", "US"];
    private static readonly string[] Currencies = ["USD", "EUR", "GBP"];

    private string UserId => HttpContext.Items["UserId"]?.ToString()!;

    // Bekleyenler önce, sonra tetiklenenler; ikisi de yeniden eskiye.
    [HttpGet]
    public async Task<ActionResult<List<PriceAlertDto>>> GetAll()
    {
        var alerts = await db.PriceAlerts.AsNoTracking().Where(a => a.UserId == UserId)
            .OrderBy(a => a.TriggeredAt != null)
            .ThenByDescending(a => a.TriggeredAt ?? a.CreatedAt)
            .ToListAsync();
        return Ok(alerts.Select(ToDto).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<PriceAlertDto>> Add(AddPriceAlertDto dto)
    {
        var market = (dto.Market ?? string.Empty).Trim().ToUpperInvariant();
        var symbol = dto.Symbol.Trim().ToUpperInvariant();
        if (dto.TargetPrice is <= 0 or > MaxPrice)
            return BadRequest(Error("VALIDATION_ERROR", "Target price is out of range"));

        var known = dto.AssetType switch
        {
            AssetType.Stock => symbol.Length > 0 && StockMarkets.Contains(market),
            AssetType.Gold => market.Length == 0 && symbol == "XAU",
            AssetType.Currency => market.Length == 0 && Currencies.Contains(symbol),
            _ => false,
        };
        if (!known) return BadRequest(Error("INSTRUMENT_NOT_SUPPORTED", "Instrument is not supported"));

        if (await db.PriceAlerts.CountAsync(a => a.UserId == UserId && a.TriggeredAt == null) >= MaxActive)
            return BadRequest(new { error = new { code = "ALERT_LIMIT", message = "Too many active alerts", @params = new { max = MaxActive.ToString() } } });

        var name = string.Empty;
        MarketPriceResponse? quote;
        try
        {
            if (dto.AssetType == AssetType.Stock)
            {
                var instrument = await marketClient.GetInstrumentAsync(market, symbol);
                if (instrument is null) return BadRequest(Error("INSTRUMENT_NOT_SUPPORTED", "Instrument is not supported"));
                (market, symbol, name) = (instrument.Market, instrument.Symbol, instrument.Name);
            }
            quote = (await marketClient.GetPricesAsync([PriceAlert.EntryOf(market, symbol)])).FirstOrDefault();
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(ex, "Price unavailable for {Market}:{Symbol}; alert rejected", market, symbol);
            quote = null;
        }

        // Yön o anki fiyattan çıkar; fiyat yoksa alarm kurulamaz.
        if (quote?.NativePrice is not { } price)
            return StatusCode(StatusCodes.Status503ServiceUnavailable, Error("PRICE_UNAVAILABLE", "Current price is unavailable"));
        if (dto.TargetPrice == price)
            return BadRequest(Error("ALERT_TARGET_REACHED", "Target equals the current price"));

        var alert = new PriceAlert
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            Market = market,
            Symbol = symbol,
            AssetType = dto.AssetType,
            Name = name,
            Currency = quote.NativeCurrency is { Length: > 0 } c ? c : "TRY",
            Direction = dto.TargetPrice > price ? AlertDirection.Above : AlertDirection.Below,
            TargetPrice = dto.TargetPrice,
            PriceAtCreate = price,
        };
        db.PriceAlerts.Add(alert);
        await db.SaveChangesAsync();
        return Ok(ToDto(alert));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Remove(Guid id)
    {
        var deleted = await db.PriceAlerts.Where(a => a.Id == id && a.UserId == UserId).ExecuteDeleteAsync();
        return deleted == 0 ? NotFound() : NoContent();
    }

    private static PriceAlertDto ToDto(PriceAlert a) => new()
    {
        Id = a.Id,
        Market = a.Market,
        Symbol = a.Symbol,
        AssetType = a.AssetType,
        Name = a.Name,
        Currency = a.Currency,
        Direction = a.Direction,
        TargetPrice = a.TargetPrice,
        PriceAtCreate = a.PriceAtCreate,
        CreatedAt = a.CreatedAt,
        TriggeredAt = a.TriggeredAt,
        TriggeredPrice = a.TriggeredPrice,
    };

    private static object Error(string code, string message) => new { error = new { code, message } };
}
