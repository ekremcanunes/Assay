using market_service.Models;

namespace market_service.Clients;

// Metotlar Yahoo'nun tanımadığı sembolde boş sonuç döner. Yahoo'ya ulaşılamazsa ya da cevap okunamazsa SourceUnavailableException fırlatır
// (GetSplitsAsync hariç: o null döner).
public interface IYahooFinanceClient
{
    // isIndex: Yahoo endekslerde önceki kapanış olarak bazen iki gün öncesini verir (ör. XU100.IS, ^HSI);
    // bu durumda önceki kapanış aynı cevaptaki günlük mumlardan okunur. Mum boşsa null döner.
    Task<YahooQuote?> GetQuoteAsync(string yahooSymbol, bool isIndex = false);

    // Kapanış serisi (sparkline). Quote ile aynı endpoint, yalnızca range farklı.
    Task<List<decimal>> GetCloseSeriesAsync(string yahooSymbol, string range);

    // OHLC + hacim serisi (grafik). Aynı endpoint; interval aralığa göre seçilir.
    // PreviousClose: ilk mumdan önceki kapanış (meta.chartPreviousClose), dönem değişiminin tabanı.
    Task<(List<Candle> Candles, string Currency, decimal? PreviousClose)> GetCandlesAsync(string yahooSymbol, string range, string interval);

    // Belirli bir tarih penceresindeki günlük kapanışlar. GetCloseSeriesAsync'in
    // tarihli/pencereli kuzeni; range= bugüne göreli olduğu için eski tarihler
    // için period1/period2 kullanılır.
    Task<(List<DailyClose> Closes, string Currency)> GetDailyClosesAsync(
        string yahooSymbol, DateOnly from, DateOnly to);

    // from tarihinden bugüne hisse bölünmeleri. null: Yahoo'ya ulaşılamadı; boş liste: bölünme yok.
    Task<List<YahooSplit>?> GetSplitsAsync(string yahooSymbol, DateOnly from);
}
