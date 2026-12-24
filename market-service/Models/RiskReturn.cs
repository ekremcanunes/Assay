namespace market_service.Models;

// Son 1 yılın getirisi ve yıllığa çevrilmiş oynaklığı (%).
public record RiskReturn(string Symbol, string Name, decimal ReturnPercent, decimal VolatilityPercent);
