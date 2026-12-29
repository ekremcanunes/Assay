using System.Globalization;
using market_service.Caching;
using market_service.Clients;
using market_service.Common;
using market_service.Models;

namespace market_service.Services;

// Grafik için OHLC serisi. Kaynak Yahoo; Yahoo sembolü YahooSymbol.ToYahoo ile üretilir.
public class PriceHistoryService : IPriceHistoryService
{
    private const decimal GramsPerOunce = 31.1034768m;

    // Desteklenen aralıklar → (Yahoo range, interval). Beyaz liste: dışarıdan gelen
    // değer doğrudan Yahoo'ya geçmez.
    private static readonly Dictionary<string, (string Range, string Interval)> Ranges = new(StringComparer.OrdinalIgnoreCase)
    {
        ["1d"] = ("1d", "5m"),
        ["1w"] = ("5d", "30m"),
        ["1mo"] = ("1mo", "1d"),
        ["3mo"] = ("3mo", "1d"),
        ["1y"] = ("1y", "1d"),
        ["5y"] = ("5y", "1wk"),
        ["10y"] = ("10y", "1d"),   // yalnız sunucu içi hesap (portföy kıyası); grafikte sunulmaz
    };

    private readonly IYahooFinanceClient _yahoo;
    private readonly IFrankfurterClient _frankfurter;
    private readonly CacheStore _cache;

    public PriceHistoryService(IYahooFinanceClient yahoo, IFrankfurterClient frankfurter,
        CacheStore cache)
    {
        _yahoo = yahoo;
        _frankfurter = frankfurter;
        _cache = cache;
    }

    // Son 10 yılın ay sonu kapanışları (son kayıt içinde bulunulan ay). Aylık getiri tablosu ve simülatör kullanır.
    // Günlük seriden alınır: aylık mumda altın, ay başının kuruyla çevrilir ve değer yanlış çıkar.
    public async Task<MonthlyCloses> GetMonthlyClosesAsync(string market, string symbol, string assetType)
    {
        market = YahooSymbol.NormalizeMarket(market);
        symbol = YahooSymbol.Normalize(symbol);

        var result = await _cache.GetOrSetAsync(CacheKeys.Monthly(assetType, market, symbol), async () =>
        {
            var history = await FetchAsync(market, symbol, assetType, ("10y", "1d"));
            if (history.Candles.Count == 0) return null;   // boş cevap önbelleğe yazılmaz, sonraki istek yeniden dener
            return new MonthlyCloses
            {
                Symbol = symbol,
                Currency = history.Currency,
                Months = history.Candles
                    .GroupBy(c => DateTimeOffset.FromUnixTimeSeconds(c.Time).UtcDateTime.ToString("yyyy-MM", CultureInfo.InvariantCulture))
                    .Select(g => new MonthClose(g.Key, g.Last().Close))
                    .ToList(),
            };
        }, _ => CacheTtl.Daily, CacheTtl.Failure);

        return result ?? new MonthlyCloses { Symbol = symbol };
    }

    private Task<PriceHistory> FetchAsync(string market, string symbol, string assetType, (string Range, string Interval) spec) =>
        assetType.Equals("Gold", StringComparison.OrdinalIgnoreCase)
            ? GoldHistoryAsync(spec)
            : assetType.Equals("Currency", StringComparison.OrdinalIgnoreCase)
                ? CurrencyHistoryAsync(symbol, spec)
                : StockHistoryAsync(market, symbol, spec);

    public static bool IsValidRange(string range) => Ranges.ContainsKey(range);

    public async Task<PriceHistory> GetHistoryAsync(string market, string symbol, string assetType, string range)
    {
        market = YahooSymbol.NormalizeMarket(market);
        symbol = YahooSymbol.Normalize(symbol);

        if (!Ranges.TryGetValue(range, out var spec))
            return new PriceHistory { Symbol = symbol, Range = range };

        // Gün içi seriler (5m, 30m) canlı sınıfta, günlük/haftalık seriler günlük sınıfta.
        var ttl = spec.Interval.EndsWith('m') ? CacheTtl.Live : CacheTtl.Daily;

        var history = await _cache.GetOrSetAsync(CacheKeys.History(assetType, market, symbol, range), async () =>
        {
            var h = await FetchAsync(market, symbol, assetType, spec);
            if (h.Candles.Count == 0) return null;   // boş seri uzun süre saklanmaz; yalnız kısa süre hatırlanır
            h.Symbol = symbol;
            h.Range = range;
            return h;
        }, _ => ttl, CacheTtl.Failure);

        // null: kaynak veri vermedi ya da kaynağa ulaşılamadı. Boş seri döner.
        return history ?? new PriceHistory { Symbol = symbol, Range = range };
    }

    private async Task<PriceHistory> StockHistoryAsync(string market, string symbol, (string Range, string Interval) spec)
    {
        var (candles, currency, previousClose) = await _yahoo.GetCandlesAsync(YahooSymbol.ToYahoo(market, symbol), spec.Range, spec.Interval);
        return new PriceHistory { Candles = candles, Currency = currency, PreviousClose = previousClose };
    }

    // Altın: GC=F USD/ons → gram TL. Her mum KENDİ GÜNÜNÜN kuruyla çevrilir.
    // Eskiden tek bir güncel kur kullanılıyordu; eğri şekli doğru çıkıyordu ama
    // tek bir günün değeri %60'a varan hata veriyordu. Alım formu artık aynı
    // kavramı sorduğu için iki yer aynı cevabı vermek zorunda (bkz. spec §5).
    private async Task<PriceHistory> GoldHistoryAsync((string Range, string Interval) spec)
    {
        // Ons tabanı (USD) gram TL'ye çevrilmediği için PreviousClose kullanılmaz.
        var (candles, _, _) = await _yahoo.GetCandlesAsync("GC=F", spec.Range, spec.Interval);
        if (candles.Count == 0) return new PriceHistory();

        var first = DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeSeconds(candles[0].Time).UtcDateTime);
        var last = DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeSeconds(candles[^1].Time).UtcDateTime);

        // Serinin başında kur bulunabilsin diye pencereyi geriye doğru genişletiyoruz.
        var rates = await _frankfurter.GetRateSeriesAsync("USD", first.AddDays(-14), last);
        if (rates.Count == 0) return new PriceHistory();

        var kept = new List<Candle>(candles.Count);
        foreach (var c in candles)
        {
            var day = DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeSeconds(c.Time).UtcDateTime);

            // Tarihi <= mum tarihi olan son kur (hafta sonu/tatil aynı kuralla çözülür)
            var rate = rates.Where(kv => kv.Key <= day).Select(kv => kv.Value).LastOrDefault();
            if (rate <= 0) continue;   // kuru olmayan mumu uydurmak yerine düşürüyoruz

            var factor = rate / GramsPerOunce;
            c.Open *= factor;
            c.High *= factor;
            c.Low *= factor;
            c.Close *= factor;
            c.Volume = null; // ons hacmi gram TL grafiğinde anlamsız
            kept.Add(c);
        }

        return new PriceHistory { Candles = kept, Currency = "TRY" };
    }

    // Döviz: Frankfurter yalnızca günlük kapanış verir → OHLC dört alan da aynı.
    // Mum değil çizgi grafiği anlamlıdır; frontend bunu Currency tipinde çizgiye çeviriyor.
    private async Task<PriceHistory> CurrencyHistoryAsync(string symbol, (string Range, string Interval) spec)
    {
        var days = spec.Range switch
        {
            "1d" => 5,
            "5d" => 10,
            "1mo" => 30,
            "3mo" => 90,
            "1y" => 365,
            "10y" => 3650,
            _ => 1825,
        };

        // Kur kendi günüyle eşlenir. Kaynak hafta sonunu atlar; sırayla gün vermek tarihleri kaydırıyordu.
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var series = await _frankfurter.GetRateSeriesAsync(symbol, today.AddDays(-days), today);

        var candles = series.Select(kv => new Candle
        {
            Time = new DateTimeOffset(kv.Key.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero).ToUnixTimeSeconds(),
            Open = kv.Value,
            High = kv.Value,
            Low = kv.Value,
            Close = kv.Value,
        }).ToList();

        return new PriceHistory { Candles = candles, Currency = "TRY" };
    }
}
