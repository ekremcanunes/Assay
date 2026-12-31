using System.Threading.RateLimiting;
using Microsoft.Extensions.Options;

namespace portfolio_service.Ask;

// Kind: answer (Text dolu) | concepts (yalnız katalog metni) | out_of_scope (web sabit ret metnini yazar)
public record AskAnswer(string Kind, string? Text, List<ConceptText> Concepts);

// Kullanıcı başına günlük soru sayacı (singleton).
public sealed class AskLimiter(IOptions<AskOptions> options) : IDisposable
{
    private readonly PartitionedRateLimiter<string> _limiter = PartitionedRateLimiter.Create<string, string>(userId =>
        RateLimitPartition.GetFixedWindowLimiter(userId, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = options.Value.DailyLimit, Window = TimeSpan.FromDays(1), QueueLimit = 0,
        }));

    public bool TryTake(string userId)
    {
        using var lease = _limiter.AttemptAcquire(userId);
        return lease.IsAcquired;
    }

    public void Dispose() => _limiter.Dispose();
}

// "Ekrana sor" akışı: kavramı seç → ekranın sayılarını oku → cevabı yazdır → denetle (PLATFORM-ROADMAP §4.5).
public class AskService(ClaudeClient claude, ConceptCatalog catalog, ScreenNumbers screenNumbers, AskRecorder recorder, ILogger<AskService> logger)
{
    public async Task<AskAnswer> AskAsync(string question, string screen, string userId, string? symbol, string lang, CancellationToken ct)
    {
        try { return await RunAsync(question, screen, userId, symbol, lang, ct); }
        finally { await recorder.SaveAsync(userId, screen, question); }
    }

    private async Task<AskAnswer> RunAsync(string question, string screen, string userId, string? symbol, string lang, CancellationToken ct)
    {
        var concepts = (await claude.SelectAsync(question, screen, lang, ct)).Select(id => catalog.Find(id)!).ToList();
        recorder.SetOutcome(concepts.Count == 0 ? "out_of_scope" : concepts[0].Id == ConceptCatalog.AssistantId ? "assistant" : "selected");
        if (concepts.Count == 0) return new AskAnswer("out_of_scope", null, []);

        var texts = concepts.Select(c => c.In(lang)).ToList();
        // "Sen kimsin?" sorusuna model cevap yazmaz; metin katalogdadır.
        if (concepts[0].Id == ConceptCatalog.AssistantId) return new AskAnswer("concepts", null, [texts[0]]);

        // Sayılar, kavramın geçtiği ekrandan okunur. Kullanıcı başka bir ekrandaysa bile sorduğu şeyin sayıları gelir;
        // öteki ekranların sayıları gönderilmez.
        var source = concepts.Any(c => c.Screens.Contains(screen)) ? screen : concepts.SelectMany(c => c.Screens).FirstOrDefault() ?? screen;
        string? numbers = null;
        try
        {
            numbers = await screenNumbers.ReadAsync(source, concepts.Select(c => c.Id).ToList(), userId, symbol, lang, ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Screen numbers are unavailable for {Screen}; answering from definitions only", source);
        }

        var definitions = string.Join("\n\n", texts.Select(t => $"{t.Name}\n{t.Plain}\n{t.Technical}"));
        var answer = await claude.AnswerAsync(question, definitions, numbers, lang, ct);
        var problem = answer == null ? "no_answer" : AnswerCheck.Problem(answer, definitions, numbers, question);
        recorder.SetOutcome(problem == null ? "shown" : $"rejected:{problem}");
        if (problem == null) return new AskAnswer("answer", answer, texts);

        // Denetimden geçmeyen cevap gösterilmez, yerine tanımlar gösterilir. Logda yalnız nedeni, ClaudeCalls tablosunda metni de durur.
        logger.LogWarning("Answer rejected: {Problem}; concepts {Concepts}", problem, string.Join(",", concepts.Select(c => c.Id)));
        return new AskAnswer("concepts", null, texts);
    }
}
