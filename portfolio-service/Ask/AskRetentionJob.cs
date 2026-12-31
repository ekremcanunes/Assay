using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using portfolio_service.Data;

namespace portfolio_service.Ask;

// Süresi dolan Claude kayıtlarını siler: açılışta bir kez, sonra günde bir.
public class AskRetentionJob(IServiceScopeFactory scopeFactory, IOptions<AskOptions> options, ILogger<AskRetentionJob> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromDays(1));
        try
        {
            do
            {
                try
                {
                    var limit = DateTime.UtcNow.AddDays(-options.Value.RetentionDays);
                    await using var scope = scopeFactory.CreateAsyncScope();
                    var deleted = await scope.ServiceProvider.GetRequiredService<AppDbContext>().ClaudeCalls
                        .Where(c => c.CreatedAt < limit).ExecuteDeleteAsync(stoppingToken);
                    if (deleted > 0) logger.LogInformation("Expired Claude calls deleted: {Count}", deleted);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(ex, "Expired Claude calls could not be deleted; next run in 1 day");
                }
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }
}
