namespace trading_service.Common;

// Arka plan döngüsünü hemen uyandırır. Böylece döngü veritabanına her saniye sormaz, iş çıkınca bakar.
public class WorkSignal
{
    private readonly SemaphoreSlim _semaphore = new(0, 1);

    public void Set()
    {
        try { _semaphore.Release(); }
        catch (SemaphoreFullException) { /* Zaten uyandırılmış */ }
    }

    public Task WaitAsync(TimeSpan max, CancellationToken ct) => _semaphore.WaitAsync(max, ct);
}

// Outbox'a satır yazıldı; OutboxPublisher bekler.
public class OutboxSignal : WorkSignal;
