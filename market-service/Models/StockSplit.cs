namespace market_service.Models;

// Hisse bölünmesi (BIST'te bedelsiz). Ratio: eski 1 hissenin yerine geçen hisse sayısı (1'e 2 → 2).
public class StockSplit
{
    public string Market { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;

    // Yeni adet ve yeni fiyatın geçerli olduğu ilk işlem günü
    public DateOnly Date { get; set; }
    public decimal Ratio { get; set; }

    // Yahoo eski fiyatları bu oranla düzeltir; oran doğruysa bölünme gününde seri sıçramaz.
    // false: sıçrama var, orana güvenilmez (ör. bedelli artırımla karışan HEKTS 2021 ve 2022).
    public bool Reliable { get; set; }
}
