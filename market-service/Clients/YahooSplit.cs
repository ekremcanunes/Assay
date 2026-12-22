namespace market_service.Clients;

// CloseBefore/CloseAfter: bölünmeden önceki son ve bölünme günündeki (ya da sonraki ilk) kapanış.
// İkisi de Yahoo'nun bölünmeye göre düzelttiği değerlerdir.
public record YahooSplit(DateOnly Date, decimal Ratio, decimal CloseBefore, decimal CloseAfter);
