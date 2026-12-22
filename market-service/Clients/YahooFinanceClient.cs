using System.Text.Json;
using market_service.Common;
using market_service.Models;

namespace market_service.Clients;
//YahooFinanceClient, Yahoo Finance üzerinden hisse senedi veya finansal enstrümanların güncel fiyat bilgilerini çekmek için yazılmıştır.
public class YahooFinanceClient(HttpClient httpClient, ILogger<YahooFinanceClient> logger) : IYahooFinanceClient // HttpClient ve logger örnekleri sınıfın yapıcısı üzerinden alınır. Eski yöntemle bağımlılık enjeksiyonu yapılır.
{
    

    public async Task<YahooQuote?> GetQuoteAsync(string yahooSymbol) // Yahoo Finance üzerinden belirli bir sembolün güncel fiyat bilgisini alır.

    {
        try
        {
            var url = $"https://query1.finance.yahoo.com/v8/finance/chart/{Uri.EscapeDataString(yahooSymbol)}?interval=1d&range=1d";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            
            request.Headers.Add("User-Agent", "Mozilla/5.0"); // Yahoo varsayılan istemcileri engeller; tarayıcı User-Agent gerekli
            
            var response = await httpClient.SendAsync(request); // İstek gönderiliyor.
            response.EnsureSuccessStatusCode(); // Başarısız HTTP yanıtları burada yakalanacak.


            var json = await response.Content.ReadAsStringAsync(); // JSON yanıtı okunuyor.
            using var doc = JsonDocument.Parse(json);  // JSON belgesi parse ediliyor.

            var result = doc.RootElement.GetProperty("chart").GetProperty("result"); // Chart verisi alınıyor.
            if (result.ValueKind != JsonValueKind.Array || result.GetArrayLength() == 0)  // Result dizisi boşsa null döndür.
                return null;

            var meta = result[0].GetProperty("meta"); // Meta bilgisi alınıyor.

            if (!TryGetDecimal(meta, "regularMarketPrice", out var price))  // Güncel piyasa fiyatı alınamazsa uyarı ver ve null döndür.
            {
                logger.LogWarning("No price in Yahoo response for {Symbol}", LogSanitizer.ForLog(yahooSymbol)); // Uyarı logu yazılıyor.
                return null;
            }

            decimal? prevClose = TryGetDecimal(meta, "previousClose", out var pc) ? pc   // Önce previousClose deneniyor
                : TryGetDecimal(meta, "chartPreviousClose", out var cpc) ? cpc : null; // Yoksa chartPreviousClose kullanılıyor

            // Seans sınırları: currentTradingPeriod.regular { start, end } (Unix saniye)
            JsonElement session = default;
            var hasSession = meta.TryGetProperty("currentTradingPeriod", out var period)
                && period.TryGetProperty("regular", out session);

            return new YahooQuote(
                Price: price,
                PreviousClose: prevClose,
                DayHigh: TryGetDecimal(meta, "regularMarketDayHigh", out var dh) ? dh : null,
                DayLow: TryGetDecimal(meta, "regularMarketDayLow", out var dl) ? dl : null,
                Week52High: TryGetDecimal(meta, "fiftyTwoWeekHigh", out var wh) ? wh : null,
                Week52Low: TryGetDecimal(meta, "fiftyTwoWeekLow", out var wl) ? wl : null,
                Volume: meta.TryGetProperty("regularMarketVolume", out var v) && v.ValueKind == JsonValueKind.Number ? v.GetInt64() : null,
                Currency: meta.TryGetProperty("currency", out var c) ? c.GetString() ?? "USD" : "USD",
                Exchange: meta.TryGetProperty("exchangeName", out var e) ? e.GetString() ?? string.Empty : string.Empty,
                MarketTime: TryGetUnixTime(meta, "regularMarketTime"),
                SessionStart: hasSession ? TryGetUnixTime(session, "start") : null,
                SessionEnd: hasSession ? TryGetUnixTime(session, "end") : null);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to get Yahoo quote for {Symbol}", LogSanitizer.ForLog(yahooSymbol));
            return null;
        }
    }

    public async Task<List<decimal>> GetCloseSeriesAsync(string yahooSymbol, string range)
    {
        try
        {
            var url = $"https://query1.finance.yahoo.com/v8/finance/chart/{Uri.EscapeDataString(yahooSymbol)}?interval=1d&range={Uri.EscapeDataString(range)}";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Add("User-Agent", "Mozilla/5.0");

            var response = await httpClient.SendAsync(request);
            response.EnsureSuccessStatusCode();

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var result = doc.RootElement.GetProperty("chart").GetProperty("result");
            if (result.ValueKind != JsonValueKind.Array || result.GetArrayLength() == 0)
                return [];

            var closes = result[0].GetProperty("indicators").GetProperty("quote")[0].GetProperty("close");

            // Tatil/durdurma günlerinde null gelir → atlanır
            return closes.EnumerateArray()
                .Where(c => c.ValueKind == JsonValueKind.Number)
                .Select(c => c.GetDecimal())
                .ToList();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to get Yahoo series for {Symbol}", LogSanitizer.ForLog(yahooSymbol));
            return [];
        }
    }

    public async Task<(List<Candle> Candles, string Currency, decimal? PreviousClose)> GetCandlesAsync(string yahooSymbol, string range, string interval)
    {
        try
        {
            var url = $"https://query1.finance.yahoo.com/v8/finance/chart/{Uri.EscapeDataString(yahooSymbol)}"
                    + $"?interval={Uri.EscapeDataString(interval)}&range={Uri.EscapeDataString(range)}";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Add("User-Agent", "Mozilla/5.0");

            var response = await httpClient.SendAsync(request);
            response.EnsureSuccessStatusCode();

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var result = doc.RootElement.GetProperty("chart").GetProperty("result");
            if (result.ValueKind != JsonValueKind.Array || result.GetArrayLength() == 0)
                return ([], string.Empty, null);

            var root = result[0];
            var stamps = root.GetProperty("timestamp");
            var q = root.GetProperty("indicators").GetProperty("quote")[0];
            var meta = root.GetProperty("meta");
            var currency = meta.TryGetProperty("currency", out var c)
                ? c.GetString() ?? string.Empty : string.Empty;
            decimal? previousClose = TryGetDecimal(meta, "chartPreviousClose", out var cpc) ? cpc : null;

            var opens = q.GetProperty("open");
            var highs = q.GetProperty("high");
            var lows = q.GetProperty("low");
            var closes = q.GetProperty("close");
            var volumes = q.TryGetProperty("volume", out var v) ? v : default;

            var candles = new List<Candle>(stamps.GetArrayLength());
            for (var i = 0; i < stamps.GetArrayLength(); i++)
            {
                // Tatil/durdurma barlarında OHLC null gelir → mum atlanır
                if (opens[i].ValueKind != JsonValueKind.Number || highs[i].ValueKind != JsonValueKind.Number ||
                    lows[i].ValueKind != JsonValueKind.Number || closes[i].ValueKind != JsonValueKind.Number)
                    continue;

                candles.Add(new Candle
                {
                    Time = stamps[i].GetInt64(),
                    Open = opens[i].GetDecimal(),
                    High = highs[i].GetDecimal(),
                    Low = lows[i].GetDecimal(),
                    Close = closes[i].GetDecimal(),
                    Volume = volumes.ValueKind == JsonValueKind.Array && volumes[i].ValueKind == JsonValueKind.Number
                        ? volumes[i].GetInt64() : null,
                });
            }

            return (candles, currency, previousClose);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to get Yahoo candles for {Symbol}", LogSanitizer.ForLog(yahooSymbol));
            return ([], string.Empty, null);
        }
    }

    public async Task<(List<DailyClose> Closes, string Currency)> GetDailyClosesAsync(
        string yahooSymbol, DateOnly from, DateOnly to)
    {
        try
        {
            var p1 = new DateTimeOffset(from.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero).ToUnixTimeSeconds();
            // +1 gün: period2 dışlayıcı davranabiliyor, hedef gün pencerede kalsın
            var p2 = new DateTimeOffset(to.AddDays(1).ToDateTime(TimeOnly.MinValue), TimeSpan.Zero).ToUnixTimeSeconds();

            var url = $"https://query1.finance.yahoo.com/v8/finance/chart/{Uri.EscapeDataString(yahooSymbol)}"
                    + $"?interval=1d&period1={p1}&period2={p2}";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Add("User-Agent", "Mozilla/5.0");

            var response = await httpClient.SendAsync(request);
            response.EnsureSuccessStatusCode();

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var result = doc.RootElement.GetProperty("chart").GetProperty("result");
            if (result.ValueKind != JsonValueKind.Array || result.GetArrayLength() == 0)
                return ([], string.Empty);

            var root = result[0];
            var stamps = root.GetProperty("timestamp");
            var closes = root.GetProperty("indicators").GetProperty("quote")[0].GetProperty("close");
            var currency = root.GetProperty("meta").TryGetProperty("currency", out var c)
                ? c.GetString() ?? string.Empty : string.Empty;

            var list = new List<DailyClose>(stamps.GetArrayLength());
            for (var i = 0; i < stamps.GetArrayLength(); i++)
            {
                // Tatil/durdurma günlerinde close null gelir → atlanır
                if (closes[i].ValueKind != JsonValueKind.Number) continue;

                var date = DateOnly.FromDateTime(
                    DateTimeOffset.FromUnixTimeSeconds(stamps[i].GetInt64()).UtcDateTime);
                list.Add(new DailyClose(date, closes[i].GetDecimal()));
            }

            return (list, currency);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to get Yahoo daily closes for {Symbol}", LogSanitizer.ForLog(yahooSymbol));
            return ([], string.Empty);
        }
    }

    public async Task<List<YahooSplit>?> GetSplitsAsync(string yahooSymbol, DateOnly from)
    {
        try
        {
            var p1 = new DateTimeOffset(from.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero).ToUnixTimeSeconds();
            var p2 = DateTimeOffset.UtcNow.AddDays(1).ToUnixTimeSeconds();

            var url = $"https://query1.finance.yahoo.com/v8/finance/chart/{Uri.EscapeDataString(yahooSymbol)}"
                    + $"?interval=1d&period1={p1}&period2={p2}&events=split";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Add("User-Agent", "Mozilla/5.0");

            var response = await httpClient.SendAsync(request);
            response.EnsureSuccessStatusCode();

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var result = doc.RootElement.GetProperty("chart").GetProperty("result");
            if (result.ValueKind != JsonValueKind.Array || result.GetArrayLength() == 0)
                return [];

            // Hiç bölünme yoksa Yahoo "events" alanını göndermez
            var root = result[0];
            if (!root.TryGetProperty("events", out var events) || !events.TryGetProperty("splits", out var splits))
                return [];

            var stamps = root.GetProperty("timestamp");
            var closes = root.GetProperty("indicators").GetProperty("quote")[0].GetProperty("close");
            var bars = Enumerable.Range(0, stamps.GetArrayLength())
                .Where(i => closes[i].ValueKind == JsonValueKind.Number)
                .Select(i => (Time: stamps[i].GetInt64(), Close: closes[i].GetDecimal()))
                .ToList();

            var list = new List<YahooSplit>();
            foreach (var split in splits.EnumerateObject().Select(p => p.Value))
            {
                var time = split.GetProperty("date").GetInt64();
                var numerator = split.GetProperty("numerator").GetDecimal();
                var denominator = split.GetProperty("denominator").GetDecimal();
                if (numerator <= 0 || denominator <= 0) continue;

                // Bölünme günü henüz işlem görmediyse fiyat da eski adede göredir; bölünme o zaman listeye girer.
                var after = bars.FindIndex(b => b.Time >= time);
                if (after <= 0) continue;

                list.Add(new YahooSplit(
                    DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeSeconds(time).UtcDateTime),
                    numerator / denominator, bars[after - 1].Close, bars[after].Close));
            }

            return list;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to get Yahoo splits for {Symbol}", LogSanitizer.ForLog(yahooSymbol));
            return null;
        }
    }

    private static DateTimeOffset? TryGetUnixTime(JsonElement el, string prop) =>
        el.TryGetProperty(prop, out var p) && p.ValueKind == JsonValueKind.Number
            ? DateTimeOffset.FromUnixTimeSeconds(p.GetInt64())
            : null;

    private static bool TryGetDecimal(JsonElement el, string prop, out decimal value)
    {
        value = 0m;
        if (el.TryGetProperty(prop, out var p) && p.ValueKind == JsonValueKind.Number)
        {
            value = p.GetDecimal();
            return true;
        }
        return false;
    }
}
