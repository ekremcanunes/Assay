using trading_service.Models;

namespace trading_service.Common;

// Emrin durum değişimi: değişim başına bir satır (LOGGING.md §4 "İş olayı"). Grafana'daki emir paneli bu satırları sayar.
// Hisse, adet ve tutar yazılmaz: kullanıcının finansal pozisyonu loglanmaz.
public static class OrderLog
{
    public static void LogOrderStatus(this ILogger logger, Guid orderId, OrderStatus status, string? reason = null) =>
        logger.LogInformation("Order {OrderId} is {OrderStatus}; reason: {Reason}", orderId, status, reason ?? "none");
}
