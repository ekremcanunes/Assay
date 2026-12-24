namespace portfolio_service.Clients;

public interface IMarketServiceClient
{
    Task<List<MarketPriceResponse>> GetPricesAsync(IEnumerable<string> symbols);
    Task<List<SymbolSearchResponse>> SearchAsync(string query);
    Task<MarketOverviewResponse> GetOverviewAsync();
    Task<List<MarketQuoteResponse>> GetIndexStocksAsync(string indexCode);
    Task<List<MarketQuoteResponse>> GetWorldIndicesAsync();
    Task<List<RiskReturnResponse>> GetRiskReturnAsync();
    Task<PriceHistoryResponse> GetHistoryAsync(string market, string symbol, string assetType, string range);
    Task<MonthlyClosesResponse> GetMonthlyClosesAsync(string market, string symbol, string assetType);
    // Arka plan işi için: kullanıcı oturumu gerektirmez (market-service /internal/prices).
    Task<List<MarketPriceResponse>> GetPricesInternalAsync(IEnumerable<string> symbols);
    Task<PriceOnDateResponse> GetPriceOnAsync(string market, string symbol, string assetType, string date);
    // entries: "BIST:BIMAS", "US:NVDA"
    Task<List<StockSplitResponse>> GetSplitsAsync(IEnumerable<string> entries);
    Task<SymbolSearchResponse?> GetInstrumentAsync(string market, string symbol);
}
