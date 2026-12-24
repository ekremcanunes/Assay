namespace portfolio_service.Clients;

public class MonthlyClosesResponse
{
    public string Symbol { get; set; } = string.Empty;
    public string Currency { get; set; } = string.Empty;
    public List<MonthCloseResponse> Months { get; set; } = new();
}

public record MonthCloseResponse(string Month, decimal Close);
