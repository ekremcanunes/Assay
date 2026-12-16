namespace portfolio_service.Models;

public class Transaction
{
    public Guid Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public TransactionType Type { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "TRY";
    public string Category { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = new();
    public string? Description { get; set; }
    public DateTime Date { get; set; }
    // Varlık işlemleri (AssetBuy/AssetSell) için: Amount = Quantity * UnitPrice
    public string? Symbol { get; set; }
    // Asset.Market'in kopyası. Varlık tamamen satılıp silinince AssetId null olur;
    // lot geçmişi (Symbol, Market) ile bulunduğu için market işlemde de tutulur.
    public string Market { get; set; } = string.Empty;
    public decimal? Quantity { get; set; }
    public decimal? UnitPrice { get; set; }
    // İşlem tarihindeki (Date) 1 USD'nin TL karşılığı. TL bazında kâr-zarar için.
    // Kur alınamazsa null kalır; işlem engellenmez.
    public decimal? UsdTryRate { get; set; }
    // Fiyat sistemden mi otomatik geldi, kullanıcı mı yazdı. Bilgi amaçlı (istemci beyanı);
    // hiçbir karar buna dayanmaz. Bu alan eklenmeden önceki kayıtlarda null.
    public PriceSource? PriceSource { get; set; }
    // Sadece AssetSell: (satış fiyatı - ort. maliyet) * miktar, işlem para biriminde
    public decimal? RealizedProfitLoss { get; set; }
    // Alım/satışta: bu işleme uygulanmış bölünmelerin toplam oranı. Quantity ve UnitPrice girildiği gibi kalır;
    // bugünkü hisseyle adet = Quantity * SplitFactor. AssetSplit'te: o bölünmenin oranı (1'e 2 → 2).
    public decimal SplitFactor { get; set; } = 1m;
    // Bu güne kadarki bölünmelere bakıldı (uygulandı, gerekmedi ya da kullanıcı adedi doğruladı). null: hiç bakılmadı.
    public DateOnly? SplitsHandledUntil { get; set; }
    public Guid? AssetId { get; set; }
    public Asset? Asset { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
