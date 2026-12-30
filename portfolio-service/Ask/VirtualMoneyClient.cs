namespace portfolio_service.Ask;

// Portföy ve Cüzdan ekranlarının sayıları: trading-service ve payment-service'in tarayıcıya açık uçları, kullanıcının kendi oturumuyla.
// Yetkiyi o servisler denetler; burada başka kullanıcının verisi istenemez.
public class VirtualMoneyClient(IHttpClientFactory factory, IHttpContextAccessor accessor, IConfiguration configuration)
{
    private readonly string? _trading = configuration["ServiceUrls:TradingService"];
    private readonly string? _payment = configuration["ServiceUrls:PaymentService"];

    // Servisler her ortamda kurulu değildir (PAYMENT-MODULE.md "Sınırlar").
    public bool Enabled => !string.IsNullOrWhiteSpace(_trading) && !string.IsNullOrWhiteSpace(_payment);

    public Task<List<VirtualPosition>> PositionsAsync(CancellationToken ct) => GetAsync<List<VirtualPosition>>($"{_trading}/api/trading/positions", ct);
    public Task<List<VirtualOrder>> OrdersAsync(CancellationToken ct) => GetAsync<List<VirtualOrder>>($"{_trading}/api/trading/orders", ct);
    public Task<VirtualSummary> SummaryAsync(CancellationToken ct) => GetAsync<VirtualSummary>($"{_trading}/api/trading/summary", ct);
    public Task<List<VirtualBalance>> WalletAsync(CancellationToken ct) => GetAsync<List<VirtualBalance>>($"{_payment}/api/payments/wallet", ct);
    public Task<VirtualFunding> FundingAsync(CancellationToken ct) => GetAsync<VirtualFunding>($"{_payment}/api/payments/wallet/funding", ct);

    private async Task<T> GetAsync<T>(string url, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        if (accessor.HttpContext?.Request.Headers.Cookie.ToString() is { Length: > 0 } cookie) request.Headers.Add("Cookie", cookie);
        using var response = await factory.CreateClient("VirtualMoney").SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<T>(ct) ?? throw new HttpRequestException("Empty response");
    }
}
