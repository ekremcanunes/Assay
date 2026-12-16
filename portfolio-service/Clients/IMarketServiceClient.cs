namespace portfolio_service.Clients;

public interface IMarketServiceClient
{
    Task<List<MarketPriceResponse>> GetPricesAsync(IEnumerable<string> symbols);
    Task<List<SymbolSearchResponse>> SearchAsync(string query);
    Task<MarketOverviewResponse> GetOverviewAsync();
    Task<List<MarketQuoteResponse>> GetIndexStocksAsync(string indexCode);
    Task<PriceHistoryResponse> GetHistoryAsync(string market, string symbol, string assetType, string range);
    Task<PriceOnDateResponse> GetPriceOnAsync(string market, string symbol, string assetType, string date);
    // entries: "BIST:BIMAS", "US:NVDA"
    Task<List<StockSplitResponse>> GetSplitsAsync(IEnumerable<string> entries);
    Task<SymbolSearchResponse?> GetInstrumentAsync(string market, string symbol);
}
