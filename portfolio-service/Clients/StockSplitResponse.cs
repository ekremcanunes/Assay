namespace portfolio_service.Clients;

// market-service StockSplit karşılığı. Ratio: eski 1 hissenin yerine geçen hisse sayısı (1'e 2 → 2).
public class StockSplitResponse
{
    public string Market { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;
    public DateOnly Date { get; set; }
    public decimal Ratio { get; set; }
    public bool Reliable { get; set; }
}
