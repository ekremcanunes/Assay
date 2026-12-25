namespace trading_service.Services;

// Emir kuralları. Ayarlar: Trading__PriceDelayMinutes, Trading__CommissionPercent.
public class TradingRules(IConfiguration configuration)
{
    private static readonly TimeSpan IstanbulOffset = TimeSpan.FromHours(3);
    private static readonly TimeSpan Opens = new(10, 0, 0);
    private static readonly TimeSpan Closes = new(18, 0, 0);
    // BIST'te günlük fiyat sınırı %10'dur; ayrılan para aynı gün içindeki en yüksek fiyata yeter.
    private const decimal DailyLimit = 1.10m;

    public TimeSpan PriceDelay { get; } = TimeSpan.FromMinutes(configuration.GetValue("Trading:PriceDelayMinutes", 15));
    private decimal CommissionRate { get; } = configuration.GetValue("Trading:CommissionPercent", 0.2m) / 100;

    public decimal Commission(decimal gross) => decimal.Round(gross * CommissionRate, 2, MidpointRounding.AwayFromZero);

    public decimal Reserve(decimal price, int quantity)
    {
        var worst = decimal.Round(price * quantity * DailyLimit, 2, MidpointRounding.ToPositiveInfinity);
        return worst + Commission(worst);
    }

    // Kaynak fiyat gecikmelidir: şu an okunan fiyat aslında PriceDelay önceki piyasadır.
    public bool SessionOpenAt(DateTime fetchedAtUtc)
    {
        var market = fetchedAtUtc - PriceDelay + IstanbulOffset;
        return market.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday)
            && market.TimeOfDay >= Opens && market.TimeOfDay <= Closes;
    }

    // Emir yalnız kendisinden sonraki piyasa fiyatıyla gerçekleşir; önceki fiyatı bilen avantaj sağlayamaz.
    public bool CanFill(DateTime orderCreatedAt, DateTime fetchedAtUtc) =>
        fetchedAtUtc - PriceDelay >= orderCreatedAt && SessionOpenAt(fetchedAtUtc);

    // CanFill'in ilk kez sağlanabileceği an; seans kapalıyken sonraki açılış + PriceDelay. Resmi tatili bilmez.
    public DateTime EarliestFillAt(DateTime orderCreatedAt)
    {
        var fetchedAt = orderCreatedAt + PriceDelay;
        if (SessionOpenAt(fetchedAt)) return fetchedAt;

        var market = orderCreatedAt + IstanbulOffset;
        var opening = market.Date + Opens;
        while (opening < market || opening.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday) opening = opening.AddDays(1);
        return opening - IstanbulOffset + PriceDelay;
    }
}
