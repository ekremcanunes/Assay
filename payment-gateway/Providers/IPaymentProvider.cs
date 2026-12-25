namespace payment_gateway.Providers;

// payment-service'in konuştuğu dil. Sağlayıcının kodları ve alan adları bu sınırdan içeri girmez.
public enum PaymentStatus { Processing, Succeeded, Failed, NotFound }

public record PaymentRequest(Guid PaymentId, decimal Amount, string Currency, string Card);

public record PaymentResult(Guid PaymentId, PaymentStatus Status, string? ProviderReference = null,
    string? FailureReason = null, DateTime? ExpectedAt = null);

// Yeni sağlayıcı = bu arayüzün yeni bir uygulaması.
public interface IPaymentProvider
{
    Task<PaymentResult> SubmitAsync(PaymentRequest request, CancellationToken ct);
    Task<PaymentResult> GetAsync(Guid paymentId, CancellationToken ct);
    // İmza geçersizse null.
    PaymentResult? ReadWebhook(IHeaderDictionary headers, string body);
}

// Sağlayıcıya ulaşılamadı ya da cevap alınamadı: işlemin sonucu belli değildir, başarısız sayılmaz.
public class ProviderUnavailableException(string message, Exception? inner = null) : Exception(message, inner);
