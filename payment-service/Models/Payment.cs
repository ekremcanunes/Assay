namespace payment_service.Models;

// Durumların anlamı ve geçişleri: PAYMENT-MODULE.md "Para yükleme".
public enum PaymentStatus { Pending, Processing, Review, Succeeded, Failed }

public class Payment
{
    public static readonly PaymentStatus[] Open = [PaymentStatus.Pending, PaymentStatus.Processing, PaymentStatus.Review];

    public Guid Id { get; set; }
    public required string UserId { get; set; }
    public required string IdempotencyKey { get; set; }
    public decimal Amount { get; set; }
    public required string Currency { get; set; }
    public required string Card { get; set; }
    public PaymentStatus Status { get; set; }
    public string? ProviderReference { get; set; }
    public string? FailureReason { get; set; }
    public DateTime? ExpectedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
    // PaymentWorker'ın sıradaki denemesi
    public int Attempts { get; set; }
    public DateTime NextAttemptAt { get; set; } = DateTime.UtcNow;
}

public class FxQuote
{
    public Guid Id { get; set; }
    public required string UserId { get; set; }
    public required string FromCurrency { get; set; }
    public required string ToCurrency { get; set; }
    public decimal FromAmount { get; set; }
    public decimal ToAmount { get; set; }
    // 1 USD kaç TL (makas dahil)
    public decimal Rate { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
}

public enum HoldStatus { Active, Settled, Released }

// Alış emri için ayrılan para
public class Hold
{
    public Guid OrderId { get; set; }
    public required string UserId { get; set; }
    public required string Currency { get; set; }
    public decimal Amount { get; set; }
    public HoldStatus Status { get; set; }
}
