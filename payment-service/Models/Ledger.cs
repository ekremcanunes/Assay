namespace payment_service.Models;

// Kullanıcı hesapları: Available, Held. Diğerleri sistemin karşı hesaplarıdır.
public enum AccountKind { Available, Held, ProviderClearing, FxPool, Market }
public enum EntryKind { Deposit, Fx, Hold, BuySettled, HoldReleased, Sale }

public class Account
{
    public const string SystemOwner = "system";

    public Guid Id { get; set; }
    public required string Owner { get; set; }
    public AccountKind Kind { get; set; }
    public required string Currency { get; set; }
    // Defter satırlarının toplamıdır, hızlı okumak için tutulur. Sistem hesaplarında null:
    // her işlem aynı satırı kilitlemesin diye onların bakiyesi yalnız defterden hesaplanır.
    public decimal? Balance { get; set; }
}

public class LedgerTransaction
{
    public Guid Id { get; set; }
    public EntryKind Kind { get; set; }
    // Kaynak işin numarası (ödeme, teklif, emir). Kind ile birlikte tekildir: aynı iş deftere iki kez yazılamaz.
    public Guid Reference { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<LedgerEntry> Entries { get; set; } = [];
}

public class LedgerEntry
{
    public long Id { get; set; }
    public Guid TransactionId { get; set; }
    public LedgerTransaction? Transaction { get; set; }
    public Guid AccountId { get; set; }
    public Account? Account { get; set; }
    public decimal Amount { get; set; }
}
