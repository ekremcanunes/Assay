using System.Diagnostics;
using System.Text.Json;
using portfolio_service.Data;
using portfolio_service.Models;

namespace portfolio_service.Ask;

// Bir sorunun Claude gidiş gelişlerini toplar (scoped) ve soru bitince ClaudeCalls tablosuna yazar.
public class AskRecorder(IServiceScopeFactory scopeFactory, ILogger<AskRecorder> logger)
{
    private readonly List<ClaudeCall> _calls = [];

    // Sıradaki isteğin adımı; ClaudeClient her istekten önce yazar.
    public string Step { get; set; } = string.Empty;

    public void Add(ClaudeCall call)
    {
        call.Id = Guid.NewGuid();
        call.Sequence = _calls.Count + 1;
        call.Step = Step;
        _calls.Add(call);
    }

    // Son gidiş gelişin sonucu. Yazılmayan satır "failed" kalır.
    public void SetOutcome(string outcome)
    {
        if (_calls.Count > 0) _calls[^1].Outcome = outcome;
    }

    // Kayıt yazılamazsa kullanıcı cevabını yine alır. Kendi scope'u: isteğin DbContext'indeki değişikliklere karışmaz.
    public async Task SaveAsync(string userId, string screen, string question)
    {
        if (_calls.Count == 0) return;
        var askId = Guid.NewGuid();
        foreach (var call in _calls)
        {
            call.AskId = askId;
            call.UserId = userId;
            call.Screen = screen;
            call.Question = question;
            call.TraceId = Activity.Current?.TraceId.ToString();
        }
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.ClaudeCalls.AddRange(_calls);
            // Kullanıcı sayfayı kapatsa da kayıt yazılır
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            await db.SaveChangesAsync(timeout.Token);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "{Count} Claude calls could not be saved", _calls.Count);
        }
    }
}

// SDK'nın HTTP isteğini ve cevabını olduğu gibi okur; içeriği değiştirmez.
public class ClaudeCallHandler(IHttpContextAccessor accessor) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var recorder = accessor.HttpContext?.RequestServices.GetService<AskRecorder>();
        if (recorder is null) return await base.SendAsync(request, ct);

        var call = new ClaudeCall
        {
            Url = $"{request.Method} {request.RequestUri}",
            Request = AsJson(request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(ct)),
        };
        call.Model = Read(call.Request, root => root.GetProperty("model").GetString());
        recorder.Add(call);

        var started = Stopwatch.GetTimestamp();
        try
        {
            var response = await base.SendAsync(request, ct);
            call.StatusCode = (int)response.StatusCode;
            call.ProviderRequestId = response.Headers.TryGetValues("request-id", out var ids) ? ids.FirstOrDefault() : null;
            // Gövde belleğe alınır; SDK aynı gövdeyi sonra yeniden okur
            await response.Content.LoadIntoBufferAsync(ct);
            call.Response = AsJson(await response.Content.ReadAsStringAsync(ct));
            call.InputTokens = Read(call.Response, root => (int?)root.GetProperty("usage").GetProperty("input_tokens").GetInt32());
            call.OutputTokens = Read(call.Response, root => (int?)root.GetProperty("usage").GetProperty("output_tokens").GetInt32());
            return response;
        }
        catch (Exception ex)
        {
            call.Error = $"{ex.GetType().Name}: {ex.Message}";
            throw;
        }
        finally
        {
            call.DurationMs = (int)Stopwatch.GetElapsedTime(started).TotalMilliseconds;
        }
    }

    // Kolon türü json'dır. JSON olmayan gövde (ör. aradaki bir sunucunun hata sayfası) JSON metni olarak yazılır.
    private static string AsJson(string body)
    {
        try
        {
            using var _ = JsonDocument.Parse(body);
            return body;
        }
        catch (JsonException)
        {
            return JsonSerializer.Serialize(body);
        }
    }

    // Alan yoksa (hata cevabı) null
    private static T? Read<T>(string json, Func<JsonElement, T?> read)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            return read(document.RootElement);
        }
        catch (Exception ex) when (ex is KeyNotFoundException or InvalidOperationException)
        {
            return default;
        }
    }
}
