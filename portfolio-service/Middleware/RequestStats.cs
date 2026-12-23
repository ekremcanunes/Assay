using System.Diagnostics;
using Serilog;

namespace portfolio_service.Middleware;

// Bir isteğin süresinin nereye gittiğini toplar (scoped) ve istek log satırına alan olarak ekler (LOGGING.md §5).
// Çağrı başına satır yazılmaz: satır sayısı istek sayısıyla aynı kalır (§4).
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

    public void WriteTo(IDiagnosticContext diagnosticContext)
    {
        lock (_lock)
        {
            foreach (var (name, t) in _targets)
            {
                diagnosticContext.Set($"{name}Calls", t.Calls);
                diagnosticContext.Set($"{name}Ms", Math.Round(t.Busy.TotalMilliseconds));
            }
        }
    }
}
