using payment_service.Models;

namespace payment_service.Common;

// Ödemenin durum değişimi: değişim başına bir satır (LOGGING.md §4 "İş olayı"). Grafana'daki ödeme paneli bu satırları sayar.
// Tutar yazılmaz.
public static class PaymentLog
{
    public static void LogPaymentStatus(this ILogger logger, Guid paymentId, PaymentStatus status, string? reason = null) =>
        logger.LogInformation("Payment {PaymentId} is {PaymentStatus}; reason: {Reason}", paymentId, status, reason ?? "none");
}
