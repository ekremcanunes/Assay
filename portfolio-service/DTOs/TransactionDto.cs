using portfolio_service.Models;

namespace portfolio_service.DTOs;

public class TransactionDto
{
    public Guid Id { get; set; }
    public TransactionType Type { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = new();
    public string? Description { get; set; }
    public DateTime Date { get; set; }
    public string? Symbol { get; set; }
    public string Market { get; set; } = string.Empty;
    public decimal? Quantity { get; set; }
    public decimal? UnitPrice { get; set; }
    public decimal? RealizedProfitLoss { get; set; }
    // AssetSplit'te bölünme oranı (1'e 2 → 2); alım/satışta uygulanmış bölünmelerin toplam oranı
    public decimal SplitFactor { get; set; }
    public Guid? AssetId { get; set; }
    public DateTime CreatedAt { get; set; }
}
