using portfolio_service.Models;

namespace portfolio_service.DTOs;

public class AddPriceAlertDto
{
    public AssetType AssetType { get; set; }
    public string? Market { get; set; }
    public string Symbol { get; set; } = string.Empty;
    public decimal TargetPrice { get; set; }
}

public class PriceAlertDto
{
    public Guid Id { get; set; }
    public string Market { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;
    public AssetType AssetType { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Currency { get; set; } = "TRY";
    public AlertDirection Direction { get; set; }
    public decimal TargetPrice { get; set; }
    public decimal PriceAtCreate { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? TriggeredAt { get; set; }
    public decimal? TriggeredPrice { get; set; }
}
