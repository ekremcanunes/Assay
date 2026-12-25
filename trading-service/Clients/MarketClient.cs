namespace trading_service.Clients;

public record StockPrice(string Symbol, string Market, decimal PriceInTry, decimal? PreviousClose, DateTime UpdatedAt);

// BIST fiyatları: market-service'in servisler için açtığı uç (oturum istemez).
public class MarketClient(HttpClient http)
{
    public async Task<Dictionary<string, StockPrice>> GetBistPricesAsync(IEnumerable<string> symbols, CancellationToken ct)
    {
        var query = string.Join(',', symbols.Distinct().Select(s => $"BIST:{Uri.EscapeDataString(s)}"));
        if (query.Length == 0) return [];
        var prices = await http.GetFromJsonAsync<List<StockPrice>>($"/internal/prices?symbols={query}", ct) ?? [];
        return prices.Where(p => p.Market == "BIST").DistinctBy(p => p.Symbol).ToDictionary(p => p.Symbol);
    }
}
