namespace portfolio_service.Clients;

public record RiskReturnResponse(string Symbol, string Name, decimal ReturnPercent, decimal VolatilityPercent);
