namespace portfolio_service.Ask;

// "Ekrana sor" ayarları (bölüm "Ask"). Anahtar .env'den gelir, repoya yazılmaz.
public class AskOptions
{
    public const int MaxQuestionLength = 200;

    // Boşsa özellik kapalıdır: panel "Yakında" gösterir, uç 503 döner.
    public string ApiKey { get; set; } = string.Empty;
    // Soruyu kavrama bağlayan küçük model ve cevabı yazan model.
    public string SelectModel { get; set; } = "claude-haiku-5-5";
    public string AnswerModel { get; set; } = "claude-opus-5-6";
    // Kullanıcı başına günlük soru. Sayaç bellektedir, servis yeniden başlayınca sıfırlanır; asıl tavan Console'daki harcama sınırıdır.
    public int DailyLimit { get; set; } = 30;

    // Claude kayıtları (ClaudeCalls) bu kadar gün saklanır.
    public int RetentionDays { get; set; } = 30;

    public bool Enabled => !string.IsNullOrWhiteSpace(ApiKey);
}
