namespace mock_provider.Bank;

// Kabul edip cevap vermeme (Timeout): banka işlemi kaydeder ama yanıt kaybolur. En zor ayırt edilen arıza budur.
public enum ApiFault { None, Error500, Maintenance503, Timeout }
public enum WebhookMode { Normal, Delayed, Duplicate, Never, BadSignature }
public enum DeclineReason { Random, InsufficientFunds, LimitExceeded, SuspectedFraud }

// Bankanın bütün davranışı. Kontrol sayfasından değişir, yeniden başlatma gerekmez.
public record BankSettings
{
    public int DelayMinSeconds { get; init; } = 2;
    public int DelayMaxSeconds { get; init; } = 5;
    public bool CutoffEnabled { get; init; }
    public string CutoffTime { get; init; } = "17:00";
    // Kalan yüzde reddedilir.
    public int ApprovePercent { get; init; } = 100;
    public int SilentPercent { get; init; }
    public DeclineReason DeclineReason { get; init; } = DeclineReason.Random;
    public ApiFault ApiFault { get; init; } = ApiFault.None;
    public int ApiFaultPercent { get; init; } = 100;
    public WebhookMode WebhookMode { get; init; } = WebhookMode.Normal;
    public int WebhookDelaySeconds { get; init; } = 60;

    public string? Validate()
    {
        if (DelayMinSeconds < 0 || DelayMaxSeconds > 86_400 || DelayMinSeconds > DelayMaxSeconds)
            return "Gecikme 0–86400 saniye olmalı ve en az, en çoktan büyük olmamalı.";
        if (ApprovePercent < 0 || SilentPercent < 0 || ApprovePercent + SilentPercent > 100)
            return "Onay ve cevapsız yüzdelerinin toplamı 0–100 olmalı.";
        if (ApiFaultPercent is < 0 or > 100) return "Arıza yüzdesi 0–100 olmalı.";
        if (WebhookDelaySeconds is < 0 or > 86_400) return "Webhook gecikmesi 0–86400 saniye olmalı.";
        return TimeOnly.TryParseExact(CutoffTime, "HH:mm", out _) ? null : "Kesim saati SS:DD biçiminde olmalı.";
    }
}

public record Scenario(string Id, string Name, string Description, BankSettings Settings);

public static class Scenarios
{
    public static readonly Scenario[] All =
    [
        new("normal", "Normal gün", "Her işlem 2–5 saniyede onaylanır.", new()),
        new("slow-friday", "Yavaş cuma", "Sonuç 30–120 saniye sürer, onda biri reddedilir.",
            new() { DelayMinSeconds = 30, DelayMaxSeconds = 120, ApprovePercent = 90 }),
        new("after-cutoff", "Kesim saati", "17:00'den sonra ve hafta sonu gelen işlem sonraki iş gününe kalır.",
            new() { CutoffEnabled = true }),
        new("bank-down", "Banka çöktü", "Her istek 500 döner. Ödemeler bekler, düzelince kendiliğinden gider.",
            new() { ApiFault = ApiFault.Error500 }),
        new("maintenance", "Bakım gecesi", "Her istek 503 döner.", new() { ApiFault = ApiFault.Maintenance503 }),
        new("lost-reply", "Aldı ama cevap vermedi", "Banka işlemi kaydeder, yanıt kaybolur. Çift çekim olmamalı.",
            new() { ApiFault = ApiFault.Timeout }),
        new("lost-webhook", "Para çekildi, haber gelmedi", "Onaylanır ama webhook gitmez. Ödeme servisi kendisi sormalı.",
            new() { WebhookMode = WebhookMode.Never }),
        new("double-webhook", "İki kez haber verdi", "Aynı webhook iki kez gider. Para bir kez yüklenmeli.",
            new() { WebhookMode = WebhookMode.Duplicate }),
        new("forged-webhook", "Sahte imza", "Webhook imzası bozuk. Gateway reddetmeli.",
            new() { WebhookMode = WebhookMode.BadSignature }),
        new("grumpy", "Huysuz banka", "Yarısı onay, dörtte biri ret, dörtte biri cevapsız; isteklerin %30'u 500.",
            new() { DelayMaxSeconds = 20, ApprovePercent = 50, SilentPercent = 25, ApiFault = ApiFault.Error500, ApiFaultPercent = 30 }),
    ];
}
