using Microsoft.EntityFrameworkCore;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.DTOs;
using portfolio_service.Models;

namespace portfolio_service.Services;

// Kullanıcının her alımını aynı gün aynı TL ile altın, dolar ve BIST 100 alınmış gibi yeniden oynatır; satış da
// aynı tutarda satış sayılır. Yalnız geçmişi hesaplar, öneri vermez.
public class PortfolioComparer(AppDbContext db, IAssetService assetService, IMarketServiceClient marketClient,
    ILogger<PortfolioComparer> logger)
{
    private static readonly (string Key, string Market, string Symbol, string AssetType)[] Benchmarks =
    [
        ("gold", "", "XAU", "Gold"),
        ("usd", "", "USD", "Currency"),
        ("bist100", "BIST", "XU100", "Stock"),
    ];

    private record Flow(DateOnly Day, decimal Try);

    // Gün → kapanış, eskiden yeniye
    private record Series(List<(DateOnly Day, decimal Close)> Points)
    {
        // O gün piyasa kapalıysa önceki son kapanış; seri o günden sonra başlıyorsa null
        public decimal? On(DateOnly day)
        {
            var i = Points.FindLastIndex(p => p.Day <= day);
            return i < 0 ? null : Points[i].Close;
        }
    }

    public async Task<PortfolioComparisonDto> CompareAsync(string userId)
    {
        // Önce varlıklar: bölünme düzeltmesi işlemlerdeki oranı da günceller
        var holdings = await assetService.GetHoldingsAsync(userId);
        var trades = await db.Transactions.AsNoTracking()
            .Where(t => t.UserId == userId && t.Symbol != null && t.Type != TransactionType.AssetSplit)
            .ToListAsync();
        var result = new PortfolioComparisonDto();
        if (trades.Count == 0) return result;

        var series = (await Task.WhenAll(Benchmarks.Select(b => LoadAsync(b.Market, b.Symbol, b.AssetType))))
            .Zip(Benchmarks, (s, b) => (b.Key, Series: s)).ToDictionary(x => x.Key, x => x.Series);
        var usd = series["usd"];

        var flows = new List<Flow>();
        foreach (var group in trades.GroupBy(t => (t.Market, Symbol: t.Symbol!)))
        {
            var holding = holdings.FirstOrDefault(h => h.Market == group.Key.Market && h.Symbol == group.Key.Symbol);
            var assetFlows = group.Select(t => ToFlow(t, usd)).ToList();
            if (assetFlows.Contains(null) || holding is { PriceAvailable: false }
                || !QuantityMatches(group, holding?.Quantity ?? 0))
            {
                result.Excluded.Add(group.Key.Symbol);
                continue;
            }
            flows.AddRange(assetFlows!);
            result.PortfolioValue += holding?.ValueInTry ?? 0;
        }
        // İşlemi hiç olmayan varlığın maliyeti bilinmez
        result.Excluded.AddRange(holdings.Where(h => !trades.Any(t => t.Market == h.Market && t.Symbol == h.Symbol)).Select(h => h.Symbol));

        result.NetInvested = flows.Sum(f => f.Try);
        if (flows.Count > 0)
            result.Benchmarks = Benchmarks.Select(b => new BenchmarkValueDto(b.Key, Replay(flows, series[b.Key]))).ToList();
        return result;
    }

    // Silinen ya da adedi elle değişen varlıkta işlemler bugünkü adedi vermez; kıyas yanlış çıkacağı için dışarıda kalır.
    private static bool QuantityMatches(IEnumerable<Transaction> trades, decimal held)
    {
        var expected = trades.Sum(t => (t.Quantity ?? 0) * t.SplitFactor * (t.Type == TransactionType.AssetBuy ? 1 : -1));
        return Math.Abs(expected - held) <= Math.Max(0.0001m, held * 0.001m);
    }

    private static Flow? ToFlow(Transaction t, Series usd)
    {
        var day = SplitAdjuster.MarketDay(t.Date);
        var rate = t.Currency == "USD" ? t.UsdTryRate ?? usd.On(day) : 1m;
        return rate is null ? null : new Flow(day, t.Amount * rate.Value * (t.Type == TransactionType.AssetBuy ? 1 : -1));
    }

    private static decimal? Replay(List<Flow> flows, Series series)
    {
        decimal units = 0;
        foreach (var flow in flows.OrderBy(f => f.Day))
        {
            if (series.On(flow.Day) is not { } price || price <= 0) return null;
            units += flow.Try / price;
            if (units < 0) return null;
        }
        return units * series.Points[^1].Close;
    }

    private async Task<Series> LoadAsync(string market, string symbol, string assetType)
    {
        try
        {
            var history = await marketClient.GetHistoryAsync(market, symbol, assetType, "10y");
            return new Series(history.Candles
                .Select(c => (DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeSeconds(c.Time).UtcDateTime), c.Close)).ToList());
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(ex, "Benchmark series unavailable for {Symbol}", symbol);
            return new Series([]);
        }
    }
}
