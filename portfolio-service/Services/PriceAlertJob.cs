namespace portfolio_service.Services;

// Alarmları düzenli kontrol eder. Aralık, market-service'in anlık fiyat önbelleğiyle aynıdır (CacheTtl.Live = 5 dk):
// daha sık bakmak aynı fiyatı okur.
public class PriceAlertJob(IServiceScopeFactory scopeFactory, ILogger<PriceAlertJob> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    await using var scope = scopeFactory.CreateAsyncScope();
                    await scope.ServiceProvider.GetRequiredService<PriceAlertChecker>().RunAsync(stoppingToken);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    // Yakalanmayan istisna host'u durdurur; bir çalışmanın hatası servisi düşürmemeli.
                    logger.LogError(ex, "Price alert check failed; next run in {Minutes} minutes", Interval.TotalMinutes);
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }
}
