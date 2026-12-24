using market_service.Models;

namespace market_service.Services;

// BIST 30 hisselerinin son 1 yıldaki getirisi ve oynaklığı. Seriler grafikle aynı önbellek kaydından okunur.
public class RiskReturnService(IPriceHistoryService historyService, IndexMembership membership, InstrumentCatalog catalog)
{
    private const int MaxParallel = 8;        // Yahoo'ya aynı anda giden en fazla istek (MarketOverviewService ile aynı)
    private const int TradingDays = 252;      // günlük standart sapmayı yıllığa çevirir
    private const int MinDays = 200;          // daha yeni hisse 1 yılı temsil etmez, listeye girmez

    public async Task<List<RiskReturn>> GetBist30Async()
    {
        using var gate = new SemaphoreSlim(MaxParallel);
        var rows = await Task.WhenAll(membership.Symbols(IndexConstituent.Bist30).Select(async symbol =>
        {
            await gate.WaitAsync();
            try
            {
                var history = await historyService.GetHistoryAsync("BIST", symbol, "Stock", "1y");
                return Calculate(symbol, catalog.FindName("BIST", symbol) ?? symbol,
                    history.Candles.Select(c => (double)c.Close).Where(c => c > 0).ToList());
            }
            finally
            {
                gate.Release();
            }
        }));
        return rows.Where(r => r != null).Select(r => r!).ToList();
    }

    public static RiskReturn? Calculate(string symbol, string name, IReadOnlyList<double> closes)
    {
        if (closes.Count < MinDays) return null;
        var returns = closes.Skip(1).Zip(closes, (now, before) => now / before - 1).ToList();
        var mean = returns.Average();
        var variance = returns.Sum(r => (r - mean) * (r - mean)) / (returns.Count - 1);
        return new RiskReturn(symbol, name,
            (decimal)((closes[^1] / closes[0] - 1) * 100),
            (decimal)(Math.Sqrt(variance * TradingDays) * 100));
    }
}
