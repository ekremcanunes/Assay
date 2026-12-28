using market_service.Caching;
using market_service.Clients;
using market_service.Common;
using market_service.Models;

namespace market_service.Services;

// "Bu hisse ne zaman, kaça bölündü?" Kaynak Yahoo. Portföydeki adet düzeltmesi ve
// geçmiş günün gerçek fiyatı (PriceOnDateService) aynı listeyi okur.
public class StockSplitService(IYahooFinanceClient yahoo, CacheStore cache, ILogger<StockSplitService> logger)
{
    private const int YearsBack = 10;

    // BIST'te günlük sınır genelde ±%10; düzeltilmiş seride bundan büyük sıçrama oran hatasıdır.
    private const decimal MaxJump = 1.15m;

    // Tarihe göre eskiden yeniye. null: Yahoo'ya ulaşılamadı (cache'e yazılmaz). Boş liste: bölünme yok.
    public Task<List<StockSplit>?> GetAsync(string market, string symbol)
    {
        market = YahooSymbol.NormalizeMarket(market);
        symbol = YahooSymbol.Normalize(symbol);

        return cache.GetOrSetAsync(CacheKeys.Splits(market, symbol), async () =>
        {
            var splits = await yahoo.GetSplitsAsync(YahooSymbol.ToYahoo(market, symbol), MarketClock.Today.AddYears(-YearsBack));
            return splits?.Select(s => new StockSplit
            {
                Market = market,
                Symbol = symbol,
                Date = s.Date,
                Ratio = s.Ratio,
                Reliable = s.CloseAfter <= s.CloseBefore * MaxJump && s.CloseBefore <= s.CloseAfter * MaxJump,
            }).OrderBy(s => s.Date).ToList();
        }, _ => CacheTtl.Daily);
    }

    // Girdi "MARKET:SYMBOL". Geçersiz ve okunamayan hisse atlanır, sebep tek özet satırla loglanır (LOGGING.md §4).
    public async Task<List<StockSplit>> GetManyAsync(IEnumerable<string> entries)
    {
        var valid = entries.Select(MarketService.ParseEntry)
            .Where(e => YahooSymbol.IsSupportedMarket(e.Market) && YahooSymbol.IsSupportedSymbol(e.Market, e.Symbol))
            .Distinct()
            .ToList();

        var results = await Task.WhenAll(valid.Select(e => GetAsync(e.Market, e.Symbol)));

        var missingCount = results.Count(r => r is null);
        if (missingCount > 0)
            logger.LogWarning("Bölünme bilgisi {MissingCount} sembol için alınamadı", missingCount);

        return results.Where(r => r is not null).SelectMany(r => r!).ToList();
    }
}
