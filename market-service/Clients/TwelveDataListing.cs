namespace market_service.Clients;

// Twelve Data /stocks listesinin bir kaydı, ham haliyle.
// Type: Twelve Data türü (Common Stock, REIT, Warrant...); cevapta yoksa null.
public record TwelveDataListing(string Symbol, string Name, string Currency, string Exchange, string? Type);
