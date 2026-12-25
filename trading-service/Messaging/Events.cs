namespace trading_service.Messaging;

// Sözleşme: docs/20-modules/PAYMENT-MODULE.md "Event'ler". Diğer serviste aynısı vardır; birlikte değiştir.

// trading-events
public record FundsRequested(Guid OrderId, string UserId, string Currency, decimal Amount);
public record FundsReleased(Guid OrderId);
public record BuySettled(Guid OrderId, decimal Cost);
public record SaleSettled(Guid OrderId, string UserId, string Currency, decimal Proceeds);

// payment-events
public record FundsReserved(Guid OrderId);
public record FundsRejected(Guid OrderId, string Reason);
