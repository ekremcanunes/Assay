using System.Diagnostics;
using Serilog;

namespace market_service.Common;

// Bir isteğin süresinin nereye gittiğini toplar (scoped) ve istek log satırına alan olarak ekler (LOGGING.md §5).
// Çağrı başına satır yazılmaz: /overview tek istekte onlarca dış çağrı yapar (§4).
public class RequestStats
{
    private class Target
    {
        public int Calls;
        public int Active;
        public long BusySince;
        public TimeSpan Busy;
    }

    private readonly object _lock = new();   // dış çağrılar paralel gider
    private readonly Dictionary<string, Target> _targets = [];
    private int _cacheHits;
    private int _cacheMisses;

    public void CallStarted(string target)
    {
        lock (_lock)
        {
            if (!_targets.TryGetValue(target, out var t)) _targets[target] = t = new Target();
            t.Calls++;
            if (t.Active++ == 0) t.BusySince = Stopwatch.GetTimestamp();
        }
    }

    // Aynı anda giden çağrılar üst üste sayılmaz: süre, en az bir cevabın beklendiği zamandır.
    // Böylece alanların değeri isteğin toplam süresini aşmaz.
    public void CallFinished(string target)
    {
        lock (_lock)
        {
            var t = _targets[target];
            if (--t.Active == 0) t.Busy += Stopwatch.GetElapsedTime(t.BusySince);
        }
    }

    public void CacheHit() => Interlocked.Increment(ref _cacheHits);

    public void CacheMiss() => Interlocked.Increment(ref _cacheMisses);

    public void WriteTo(IDiagnosticContext diagnosticContext)
    {
        lock (_lock)
        {
            foreach (var (name, t) in _targets)
            {
                diagnosticContext.Set($"{name}Calls", t.Calls);
                diagnosticContext.Set($"{name}Ms", Math.Round(t.Busy.TotalMilliseconds));
            }

            if (_cacheHits + _cacheMisses == 0) return;
            diagnosticContext.Set("CacheHits", _cacheHits);
            diagnosticContext.Set("CacheMisses", _cacheMisses);
        }
    }
}
