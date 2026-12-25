namespace mock_provider.Bank;

public enum ChargeStatus { Received, Approved, Declined }

public record ChargeRequest(string MerchantReference, long AmountMinor, string Currency, string CardToken);

// Code: bankacılıkta kullanılan cevap kodları (ISO 8583). 00 onay, 51 yetersiz bakiye, 61 limit, 59 şüpheli işlem.
public record ChargeView(string ChargeId, string MerchantReference, long AmountMinor, string Currency,
    ChargeStatus Status, string? Code, DateTime ReceivedAt, DateTime? DueAt, DateTime? CompletedAt);

public class Charge
{
    public required string ChargeId { get; init; }
    public required ChargeRequest Request { get; init; }
    public DateTime ReceivedAt { get; init; } = DateTime.UtcNow;
    // Null: banka bu işleme hiç cevap vermeyecek.
    public DateTime? DueAt { get; init; }
    // Sonuç işlem alınırken belirlenir, DueAt gelince görünür olur.
    public required string PlannedCode { get; init; }
    public ChargeStatus Status { get; set; } = ChargeStatus.Received;
    public string? Code { get; set; }
    public DateTime? CompletedAt { get; set; }

    public ChargeView ToView() => new(ChargeId, Request.MerchantReference, Request.AmountMinor, Request.Currency,
        Status, Code, ReceivedAt, DueAt, CompletedAt);
}
