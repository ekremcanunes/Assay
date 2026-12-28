using market_service.Common;
using market_service.Models;
using market_service.Services;
using Microsoft.AspNetCore.Mvc;

namespace market_service.Controllers;

[ApiController]
[Route("api/market")]
public class MarketController : ControllerBase
{
    // Kaynağa giden yükü YahooGate sınırlar; bu sınır tek isteğin sıraya koyabileceği işi sınırlar.
    // Çağıranlar listeyi daha küçük parçalarla yollar (portfolio-service MarketServiceClient).
    private const int MaxSymbols = 300;

    private readonly IMarketService _marketService;
    private readonly ISymbolSearchService _searchService;
    private readonly IMarketOverviewService _overviewService;
    private readonly IPriceHistoryService _historyService;
    private readonly IPriceOnDateService _priceOnDateService;
    private readonly StockSplitService _splitService;
    private readonly InstrumentCatalog _catalog;

    public MarketController(IMarketService marketService, ISymbolSearchService searchService,
        IMarketOverviewService overviewService, IPriceHistoryService historyService,
        IPriceOnDateService priceOnDateService, StockSplitService splitService, InstrumentCatalog catalog)
    {
        _marketService = marketService;
        _searchService = searchService;
        _overviewService = overviewService;
        _historyService = historyService;
        _priceOnDateService = priceOnDateService;
        _splitService = splitService;
        _catalog = catalog;
    }

    // Tek varlık uçlarında sembol denetimi: hissede borsanın yazım kuralı, altın ve dövizde bilinen semboller.
    // Neden: sembol önbellek anahtarına ve Yahoo adresine girer; uydurma metin ikisini de büyütür.
    private static bool IsKnownSymbol(string assetType, string market, string symbol)
    {
        symbol = YahooSymbol.Normalize(symbol);
        return assetType.Equals("Stock", StringComparison.OrdinalIgnoreCase)
            ? YahooSymbol.IsSupportedSymbol(market, symbol)
            : MarketService.ResolveAssetType(symbol).Equals(assetType, StringComparison.OrdinalIgnoreCase);
    }

    [HttpGet("prices")]
    public async Task<ActionResult<List<MarketPrice>>> GetPrices([FromQuery] string? symbols)
    {
        if (string.IsNullOrWhiteSpace(symbols)) return Ok(new List<MarketPrice>());
        var symbolList = symbols.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (symbolList.Length > MaxSymbols) return BadRequest(new { error = "Too many symbols" });
        var prices = await _marketService.GetPricesAsync(symbolList);
        return Ok(prices);
    }

    // Arka plan işleri için (portfolio-service fiyat alarmı): kullanıcı oturumu yoktur, KratosMiddleware bu yolu atlar.
    // nginx yalnız /api/ yolunu servislere iletir; /internal dışarıdan ulaşılamaz.
    [HttpGet("/internal/prices")]
    public Task<ActionResult<List<MarketPrice>>> GetPricesInternal([FromQuery] string? symbols) => GetPrices(symbols);

    [HttpGet("price/{symbol}")]
    public async Task<ActionResult<MarketPrice>> GetPrice(string symbol, [FromQuery] string? market = null)
    {
        if (string.IsNullOrWhiteSpace(symbol)) return BadRequest();
        market = YahooSymbol.NormalizeMarket(market);
        if (!YahooSymbol.IsValidMarketFor(MarketService.ResolveAssetType(YahooSymbol.Normalize(symbol)), market))
            return BadRequest(new { error = "Unsupported market" });

        if (!IsKnownSymbol(MarketService.ResolveAssetType(YahooSymbol.Normalize(symbol)), market, symbol))
            return BadRequest(new { error = "Unsupported symbol" });

        var price = await _marketService.GetPriceAsync(market, symbol);
        if (price == null) return NotFound();
        return Ok(price);
    }

    [HttpGet("search")]
    public async Task<ActionResult<List<SymbolSearchResult>>> Search([FromQuery] string? q)
    {
        if (string.IsNullOrWhiteSpace(q) || q.Trim().Length < 2)
            return Ok(new List<SymbolSearchResult>());
        var results = await _searchService.SearchAsync(q.Trim());
        return Ok(results);
    }

    // Alım kilidi (spec §4.6): hisse aktif listede mi ve fiyatı geliyor mu. portfolio-service alımdan önce sorar.
    // Fiyat yoksa 404 değil 503: Yahoo istemcisi "sembol yok" ile "Yahoo'ya ulaşılamadı"yı ayırmıyor,
    // kesintide kullanıcıya "desteklenmiyor" denmesin (karar 2026-10-31).
    [HttpGet("instrument")]
    public async Task<ActionResult<SymbolSearchResult>> Instrument([FromQuery] string? market, [FromQuery] string? symbol)
    {
        if (string.IsNullOrWhiteSpace(symbol)) return BadRequest();
        market = YahooSymbol.NormalizeMarket(market);
        if (!YahooSymbol.IsSupportedMarket(market)) return BadRequest(new { error = "Unsupported market" });

        var instrument = _catalog.Find(market, YahooSymbol.Normalize(symbol));
        if (instrument is null) return NotFound();

        if (await _marketService.GetPriceAsync(instrument.Market, instrument.Symbol) is null)
            return StatusCode(StatusCodes.Status503ServiceUnavailable);

        return Ok(new SymbolSearchResult
        {
            Symbol = instrument.Symbol, Market = instrument.Market, Name = instrument.Name,
            Exchange = instrument.Exchange, Currency = instrument.Currency,
        });
    }

    [HttpGet("overview")]
    public async Task<ActionResult<MarketOverview>> Overview()
    {
        return Ok(await _overviewService.GetOverviewAsync());
    }

    // Dünya endeksleri: fiyat, değişim ve seans saatleri
    [HttpGet("world")]
    public async Task<ActionResult<List<MarketQuote>>> World() => Ok(await _overviewService.GetWorldIndicesAsync());

    // BIST 30: 1 yıllık getiri ve oynaklık
    [HttpGet("risk-return")]
    public async Task<ActionResult<List<RiskReturn>>> RiskReturn([FromServices] RiskReturnService service) =>
        Ok(await service.GetBist30Async());

    // Bir endeksin hisseleri (piyasa ekranındaki BIST 30 / BIST 100 segmenti).
    // indexCode, IndexConstituents tablosunun IndexCode sütunudur; yalnız tutulan endeksler kabul edilir.
    [HttpGet("index-stocks/{indexCode}")]
    public async Task<ActionResult<List<MarketQuote>>> IndexStocks(string indexCode)
    {
        indexCode = indexCode.Trim().ToUpperInvariant();
        if (indexCode is not (IndexConstituent.Bist30 or IndexConstituent.Bist100))
            return BadRequest(new { error = "Unsupported index" });
        return Ok(await _overviewService.GetIndexStocksAsync(indexCode));
    }

    // Grafik serisi. range beyaz listeye karşı doğrulanır (bkz. PriceHistoryService.Ranges).
    [HttpGet("history/{symbol}")]
    public async Task<ActionResult<PriceHistory>> History(string symbol,
        [FromQuery] string assetType = "Stock", [FromQuery] string range = "1mo", [FromQuery] string? market = null)
    {
        if (string.IsNullOrWhiteSpace(symbol)) return BadRequest();
        if (!PriceHistoryService.IsValidRange(range)) return BadRequest(new { error = "Unsupported range" });

        market = YahooSymbol.NormalizeMarket(market);
        if (!YahooSymbol.IsValidMarketFor(assetType, market)) return BadRequest(new { error = "Unsupported market" });
        if (!IsKnownSymbol(assetType, market, symbol)) return BadRequest(new { error = "Unsupported symbol" });

        return Ok(await _historyService.GetHistoryAsync(market, symbol, assetType, range));
    }

    // Ay sonu kapanışları (10 yıl): aylık getiri tablosu ve düzenli yatırım simülatörü.
    [HttpGet("monthly/{symbol}")]
    public async Task<ActionResult<MonthlyCloses>> Monthly(string symbol,
        [FromQuery] string assetType = "Stock", [FromQuery] string? market = null)
    {
        if (string.IsNullOrWhiteSpace(symbol)) return BadRequest();
        if (!PriceOnDateService.IsValidAssetType(assetType)) return BadRequest(new { error = "Unsupported assetType" });

        market = YahooSymbol.NormalizeMarket(market);
        if (!YahooSymbol.IsValidMarketFor(assetType, market)) return BadRequest(new { error = "Unsupported market" });
        if (!IsKnownSymbol(assetType, market, symbol)) return BadRequest(new { error = "Unsupported symbol" });

        return Ok(await _historyService.GetMonthlyClosesAsync(market, symbol, assetType));
    }

    // Hisse bölünmeleri (son 10 yıl). symbols: "BIST:BIMAS,US:NVDA". Portföydeki adet düzeltmesi kullanır.
    [HttpGet("splits")]
    public async Task<ActionResult<List<StockSplit>>> Splits([FromQuery] string? symbols)
    {
        if (string.IsNullOrWhiteSpace(symbols)) return Ok(new List<StockSplit>());
        var symbolList = symbols.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (symbolList.Length > MaxSymbols) return BadRequest(new { error = "Too many symbols" });
        return Ok(await _splitService.GetManyAsync(symbolList));
    }

    // Tek günün fiyatı. date ham geçmez: katı yyyy-MM-dd parse edilir.
    // Veri yoksa 404 değil, Available=false döner — "veri yok" bir hata değil.
    [HttpGet("price-on/{symbol}")]
    public async Task<ActionResult<PriceOnDate>> PriceOn(string symbol,
        [FromQuery] string assetType = "Stock", [FromQuery] string? date = null, [FromQuery] string? market = null)
    {
        if (string.IsNullOrWhiteSpace(symbol)) return BadRequest();

        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", out var parsed))
            return BadRequest(new { error = "date must be yyyy-MM-dd" });

        if (parsed > MarketClock.Today)
            return BadRequest(new { error = "date cannot be in the future" });

        if (!PriceOnDateService.IsValidAssetType(assetType))
            return BadRequest(new { error = "Unsupported assetType" });

        market = YahooSymbol.NormalizeMarket(market);
        if (!YahooSymbol.IsValidMarketFor(assetType, market)) return BadRequest(new { error = "Unsupported market" });
        if (!IsKnownSymbol(assetType, market, symbol)) return BadRequest(new { error = "Unsupported symbol" });

        return Ok(await _priceOnDateService.GetPriceOnAsync(market, symbol, assetType, parsed));
    }
}
