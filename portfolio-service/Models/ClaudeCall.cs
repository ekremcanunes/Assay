namespace portfolio_service.Models;

// Claude API'ye giden bir istek ve cevabı ("Ekrana sor" denetim kaydı). Yeniden deneme ayrı satırdır.
// Soru ve kullanıcının sayıları içerir: loglara yazılmaz, yalnız bu tabloda durur ve süresi dolunca silinir (AskRetentionJob).
public class ClaudeCall
{
    public Guid Id { get; set; }
    // Bir sorunun bütün satırları aynı AskId'yi taşır; Sequence gidiş geliş sırasıdır (1, 2, ...).
    public Guid AskId { get; set; }
    public int Sequence { get; set; }
    // select: soruyu kavrama bağlar. answer: cevabı yazar.
    public string Step { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Screen { get; set; } = string.Empty;
    public string Question { get; set; } = string.Empty;
    // Aynı isteğin log satırlarını ve zaman çizgisini bulmak için
    public string? TraceId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string Url { get; set; } = string.Empty;
    public string? Model { get; set; }
    // Ham gövdeler. Başlıklar yazılmaz: API anahtarı oradadır.
    public string Request { get; set; } = string.Empty;
    // Null: cevap gelmedi, nedeni Error'da
    public string? Response { get; set; }
    public int? StatusCode { get; set; }
    // Anthropic'in istek numarası (request-id başlığı); destek isterken sorulur
    public string? ProviderRequestId { get; set; }
    public int? InputTokens { get; set; }
    public int? OutputTokens { get; set; }
    public int DurationMs { get; set; }
    public string? Error { get; set; }
    // selected, out_of_scope, assistant, shown, rejected:<neden>, failed
    public string Outcome { get; set; } = "failed";
}
