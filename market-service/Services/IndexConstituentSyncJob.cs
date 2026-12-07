using System.Globalization;
using Cronos;
using market_service.Common;

namespace market_service.Services;

// Endeks bileşen senkronunu zamanlar. Bütün değerler ayardan gelir (BorsaIstanbul:*), kodda varsayılan yok
// (bkz. docs/superpowers/specs/2026-11-16-bist30-resmi-liste-design.md, "Değişiklik — 2026-12-07").
// Açılışta ve her cron zamanında (Türkiye saati) liste MaxAgeDays yaşına geldiyse IndexConstituentSyncer'ı çağırır.
// Twelve Data senkronundan (InstrumentSyncJob) bağımsızdır: ayrı zamanlama, ayrı hata.
public class IndexConstituentSyncJob(IServiceScopeFactory scopeFactory, IConfiguration configuration,
    IndexMembership membership, ILogger<IndexConstituentSyncJob> logger) : BackgroundService
{
    private static readonly TimeSpan MaxDelayStep = TimeSpan.FromDays(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Ayar hatasında servis çalışmaya devam eder; piyasa özeti tablodaki son listeyle sürer.
        if (!bool.TryParse(configuration["BorsaIstanbul:Enabled"], out var enabled))
        {
            logger.LogError("Index constituent sync not started: BorsaIstanbul:Enabled is missing or not true/false");
            return;
        }
        if (!enabled)
        {
            logger.LogInformation("Index constituent sync disabled: BorsaIstanbul:Enabled is false");
            return;
        }

        if (string.IsNullOrWhiteSpace(configuration["BorsaIstanbul:ConstituentsSource"]))
        {
            logger.LogError("Index constituent sync not started: BorsaIstanbul:ConstituentsSource is empty");
            return;
        }

        CronExpression cron;
        try
        {
            cron = CronExpression.Parse(configuration["BorsaIstanbul:Cron"] ?? string.Empty);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Index constituent sync not started: BorsaIstanbul:Cron is missing or invalid");
            return;
        }

        if (!int.TryParse(configuration["BorsaIstanbul:MaxAgeDays"], NumberStyles.None, CultureInfo.InvariantCulture,
                out var maxAgeDays))
        {
            logger.LogError("Index constituent sync not started: BorsaIstanbul:MaxAgeDays is missing or not a whole number 0 or above");
            return;
        }

        await RunIfDueAsync(maxAgeDays, stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            var now = DateTime.UtcNow;
            var next = cron.GetNextOccurrence(now, MarketClock.Istanbul);
            if (next is null) return;

            try
            {
                // Task.Delay ~49 günden uzun süreyi kabul etmez; uzun cron aralıklarında host çökmesin diye parça parça beklenir.
                for (var remaining = next.Value - now; remaining > TimeSpan.Zero; remaining = next.Value - DateTime.UtcNow)
                    await Task.Delay(remaining < MaxDelayStep ? remaining : MaxDelayStep, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                return;
            }

            await RunIfDueAsync(maxAgeDays, stoppingToken);
        }
    }

    // Yaş = bugün − AsOf. AsOf dosyadaki TARIH'tir; Borsa İstanbul oraya bir sonraki işlem gününü yazar,
    // bu yüzden yazmadan hemen sonra yaş 0 ya da eksidir. Tablo boşsa kaynak her zaman okunur.
    private async Task RunIfDueAsync(int maxAgeDays, CancellationToken ct)
    {
        if (membership.AsOf is { } asOf && MarketClock.Today.DayNumber - asOf.DayNumber < maxAgeDays)
        {
            logger.LogInformation("Index constituent sync ran: list as of {AsOf} is younger than {MaxAgeDays} days; source not read",
                asOf, maxAgeDays);
            return;
        }

        try
        {
            using var scope = scopeFactory.CreateScope();
            await scope.ServiceProvider.GetRequiredService<IndexConstituentSyncer>().SyncAsync(ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            // BackgroundService'te yakalanmayan istisna host'u durdurur; senkron hatası servisi düşürmemeli.
            // Tablo değişmedi; bir sonraki planlı zamanda yeniden denenir.
            logger.LogError(ex, "Index constituent sync failed");
        }
    }
}
