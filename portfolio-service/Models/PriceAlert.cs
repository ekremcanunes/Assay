namespace portfolio_service.Models;

// Yön, alarm kurulurken hedefin o anki fiyata göre yerinden çıkar; kullanıcı seçmez.
public enum AlertDirection { Above, Below }

// Fiyat alarmı: fiyat hedefe ulaşınca bir kez e-posta gider, alarm kapanır. Kimlik kuralı WatchlistItem ile aynı.
public class PriceAlert
{
    public Guid Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string Market { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;
    public AssetType AssetType { get; set; }
    public string Name { get; set; } = string.Empty;
    // TargetPrice, PriceAtCreate ve TriggeredPrice bu para birimindedir (enstrümanın kendi birimi).
    public string Currency { get; set; } = "TRY";
    public AlertDirection Direction { get; set; }
    public decimal TargetPrice { get; set; }
    public decimal PriceAtCreate { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    // Null: alarm bekliyor.
    public DateTime? TriggeredAt { get; set; }
    public decimal? TriggeredPrice { get; set; }
    // Tetiklendi ama null ise e-posta henüz gitmedi; iş yeniden dener.
    public DateTime? NotifiedAt { get; set; }

    // market-service fiyat listesindeki yazım: "BIST:THYAO", "XAU"
    public static string EntryOf(string market, string symbol) => market.Length > 0 ? $"{market}:{symbol}" : symbol;

    public bool IsReached(decimal price) =>
        Direction == AlertDirection.Above ? price >= TargetPrice : price <= TargetPrice;
}
