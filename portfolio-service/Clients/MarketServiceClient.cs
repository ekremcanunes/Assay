using System.Net;
using System.Net.Http.Json;
using portfolio_service.Middleware;
using portfolio_service.Services;

namespace portfolio_service.Clients;

public class MarketServiceClient(HttpClient httpClient, IHttpContextAccessor httpContextAccessor,
    CacheLifetime cacheLifetime) : IMarketServiceClient
{
    public Task<List<MarketPriceResponse>> GetPricesAsync(IEnumerable<string> symbols) =>
        GetListAsync<MarketPriceResponse>("/api/market/prices", symbols);

    public async Task<List<SymbolSearchResponse>> SearchAsync(string query) =>
        await GetAsync<List<SymbolSearchResponse>>($"/api/market/search?q={Uri.EscapeDataString(query)}") ?? new();

    public async Task<MarketOverviewResponse> GetOverviewAsync() =>
        await GetAsync<MarketOverviewResponse>("/api/market/overview") ?? new();

    public async Task<List<MarketQuoteResponse>> GetIndexStocksAsync(string indexCode) =>
        await GetAsync<List<MarketQuoteResponse>>($"/api/market/index-stocks/{Uri.EscapeDataString(indexCode)}") ?? new();

    public async Task<List<MarketQuoteResponse>> GetWorldIndicesAsync() =>
        await GetAsync<List<MarketQuoteResponse>>("/api/market/world") ?? new();

    public async Task<List<RiskReturnResponse>> GetRiskReturnAsync() =>
        await GetAsync<List<RiskReturnResponse>>("/api/market/risk-return") ?? new();

    public async Task<PriceHistoryResponse> GetHistoryAsync(string market, string symbol, string assetType, string range) =>
        await GetAsync<PriceHistoryResponse>($"/api/market/history/{Uri.EscapeDataString(symbol)}"
            + $"?market={Uri.EscapeDataString(market)}&assetType={Uri.EscapeDataString(assetType)}&range={Uri.EscapeDataString(range)}") ?? new();

    public async Task<MonthlyClosesResponse> GetMonthlyClosesAsync(string market, string symbol, string assetType) =>
        await GetAsync<MonthlyClosesResponse>($"/api/market/monthly/{Uri.EscapeDataString(symbol)}"
            + $"?market={Uri.EscapeDataString(market)}&assetType={Uri.EscapeDataString(assetType)}") ?? new();

    public Task<List<MarketPriceResponse>> GetPricesInternalAsync(IEnumerable<string> symbols) =>
        GetListAsync<MarketPriceResponse>("/internal/prices", symbols);

    public async Task<PriceOnDateResponse> GetPriceOnAsync(string market, string symbol, string assetType, string date) =>
        await GetAsync<PriceOnDateResponse>($"/api/market/price-on/{Uri.EscapeDataString(symbol)}"
            + $"?market={Uri.EscapeDataString(market)}&assetType={Uri.EscapeDataString(assetType)}&date={Uri.EscapeDataString(date)}") ?? new();

    public Task<List<StockSplitResponse>> GetSplitsAsync(IEnumerable<string> entries) =>
        GetListAsync<StockSplitResponse>("/api/market/splits", entries);

    // Alım kilidi (spec §4.6). 404 → null: enstrüman desteklenmiyor. 503 ve diğer hatalar, ulaşılamama
    // fırlatılır; çağıran bunları "doğrulanamadı" sayar ve alımı reddeder (fail closed).
    public async Task<SymbolSearchResponse?> GetInstrumentAsync(string market, string symbol)
    {
        try
        {
            return await GetAsync<SymbolSearchResponse>(
                $"/api/market/instrument?market={Uri.EscapeDataString(market)}&symbol={Uri.EscapeDataString(symbol)}");
        }
        catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    // Liste alan uçlar: liste parçalara bölünür ve sırayla istenir. Neden: adres satırı sınırlıdır (8 KB) ve
    // market-service tek istekte sınırlı sayıda sembol kabul eder. Her kalem kaçışlanır: içindeki & ya da #
    // iç adresi değiştiremez.
    private const int ChunkSize = 200;

    private async Task<List<T>> GetListAsync<T>(string path, IEnumerable<string> entries)
    {
        var all = new List<T>();
        foreach (var chunk in entries.Chunk(ChunkSize))
        {
            var symbols = string.Join(",", chunk.Select(Uri.EscapeDataString));
            all.AddRange(await GetAsync<List<T>>($"{path}?symbols={symbols}") ?? []);
        }
        return all;
    }

    // Tüm market-service çağrılarının tek yolu: kullanıcının cookie'si iletilir,
    // cevaptaki kalan cache ömrü (X-Cache-Expires-In) bu isteğin CacheLifetime'ına eklenir.
    private async Task<T?> GetAsync<T>(string url)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, url);

        var cookieHeader = httpContextAccessor.HttpContext?.Request.Headers["Cookie"].ToString();
        if (!string.IsNullOrEmpty(cookieHeader))
            request.Headers.Add("Cookie", cookieHeader);

        var response = await httpClient.SendAsync(request);
        response.EnsureSuccessStatusCode();

        if (response.Headers.TryGetValues(CacheLifetimeMiddleware.HeaderName, out var values)
            && int.TryParse(values.FirstOrDefault(), out var seconds))
            cacheLifetime.Report(seconds);

        return await response.Content.ReadFromJsonAsync<T>();
    }
}
