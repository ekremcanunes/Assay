using System.Net;
using market_service.Common;

namespace market_service.Clients;

// Yahoo'ya giden her çağrının geçtiği kapı (süreç geneli). Üç iş yapar:
// 1. Aynı anda en çok MaxParallel çağrı gider; fazlası sırada bekler. Hangi uçtan gelirse gelsin yük sabit kalır.
// 2. Geçici hata (zaman aşımı, 408, 429, 5xx) kısa aralıkla yeniden denenir.
// 3. Art arda FailuresToPause deneme başarısız olursa PauseFor boyunca Yahoo'ya gidilmez; sıradaki çağrılar da
//    gitmeden döner. Neden: kesinti ya da engel sırasında yeniden denemeler yükü katlar ve istekler birikir.
// Cevabın gövdesi de kapının içinde okunur: süre sınırı ve yeniden deneme gövdeyi de kapsar.
// Sınırlar tek kopya içindir; birden çok market-service kopyası ayrı ayrı sayar.
public class YahooGate(ILogger<YahooGate> logger) : DelegatingHandler
{
    private const int MaxParallel = 8;
    private const int FailuresToPause = 5;
    private static readonly TimeSpan AttemptTimeout = TimeSpan.FromSeconds(8);
    private static readonly TimeSpan MaxQueueWait = TimeSpan.FromSeconds(20);
    private static readonly TimeSpan[] RetryDelays = [TimeSpan.FromMilliseconds(400), TimeSpan.FromMilliseconds(1200)];
    private static readonly TimeSpan PauseFor = TimeSpan.FromSeconds(30);

    private static readonly SemaphoreSlim Slots = new(MaxParallel);
    private static int _failures;
    private static long _pausedUntilTicks;

    private enum Outcome { Ok, Retry, Failed }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        for (var attempt = 0; ; attempt++)
        {
            var (outcome, response, reason) = await TryOnceAsync(request, ct);
            if (outcome == Outcome.Ok)
            {
                Interlocked.Exchange(ref _failures, 0);
                return response!;
            }

            // Başarısız her deneme sayılır: aynı anda başlayan çok sayıda çağrıda duraklatma erken açılır.
            if (Interlocked.Increment(ref _failures) >= FailuresToPause)
            {
                Interlocked.Exchange(ref _failures, 0);
                Interlocked.Exchange(ref _pausedUntilTicks, (DateTime.UtcNow + PauseFor).Ticks);
                logger.LogError("Yahoo failed {Failures} attempts in a row ({Reason}); calls paused for {Seconds} s",
                    FailuresToPause, reason, PauseFor.TotalSeconds);
            }

            if (outcome == Outcome.Retry && attempt < RetryDelays.Length)
            {
                await Task.Delay(RetryDelays[attempt], ct);
                continue;
            }

            logger.LogWarning("Yahoo call failed ({Reason}) for {Path}", reason, LogSanitizer.ForLog(request.RequestUri?.AbsolutePath ?? string.Empty));
            // Engel cevabı (401, 403 gibi) çağırana iletilir; istemci onu "ulaşılamadı" sayar.
            return response ?? throw new SourceUnavailableException($"Yahoo unavailable: {reason}");
        }
    }

    // Kapı yalnız çağrı sürerken tutulur; yeniden deneme beklemesi sırayı işgal etmez.
    private async Task<(Outcome Outcome, HttpResponseMessage? Response, string Reason)> TryOnceAsync(HttpRequestMessage request, CancellationToken ct)
    {
        if (!await Slots.WaitAsync(MaxQueueWait, ct))
            throw new SourceUnavailableException("Yahoo queue is full");
        try
        {
            // Sırada beklerken duraklatma açılmış olabilir: çağrı Yahoo'ya gitmeden döner, başarısızlık sayılmaz.
            if (DateTime.UtcNow.Ticks < Interlocked.Read(ref _pausedUntilTicks))
                throw new SourceUnavailableException("Yahoo calls are paused");

            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(AttemptTimeout);
            var response = await base.SendAsync(request, timeout.Token);
            var status = response.StatusCode;
            try
            {
                if (response.IsSuccessStatusCode) await response.Content.LoadIntoBufferAsync(timeout.Token);
            }
            catch
            {
                response.Dispose();
                throw;
            }

            // 404: Yahoo sembolü tanımıyor. Kaynak çalışıyor demektir.
            if (response.IsSuccessStatusCode || status == HttpStatusCode.NotFound) return (Outcome.Ok, response, string.Empty);
            if (!IsTransient(status)) return (Outcome.Failed, response, ((int)status).ToString());

            response.Dispose();
            return (Outcome.Retry, null, ((int)status).ToString());
        }
        catch (Exception ex) when (ex is HttpRequestException or IOException)
        {
            return (Outcome.Retry, null, ex.GetType().Name);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return (Outcome.Retry, null, "timeout");
        }
        finally
        {
            Slots.Release();
        }
    }

    private static bool IsTransient(HttpStatusCode status) =>
        status is HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests || (int)status >= 500;
}
