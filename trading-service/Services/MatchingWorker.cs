using Microsoft.EntityFrameworkCore;
using trading_service.Clients;
using trading_service.Data;
using trading_service.Models;

namespace trading_service.Services;

// Açık emirleri, kendilerinden sonraki ilk uygun fiyatla gerçekleştirir.
public class MatchingWorker(IServiceScopeFactory scopeFactory, TradingRules rules, ILogger<MatchingWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                // Seans kapalıyken gerçekleşecek emir yoktur; veritabanına da sorulmaz.
                if (!rules.SessionOpenAt(DateTime.UtcNow)) continue;
                try { await RunAsync(stoppingToken); }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(ex, "Order matching failed; retrying in 30 seconds");
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }

    private async Task RunAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<TradingDbContext>();
        var ready = DateTime.UtcNow - rules.PriceDelay;
        var orders = await db.Orders.AsNoTracking()
            .Where(o => o.Status == OrderStatus.Open && o.CreatedAt <= ready)
            .OrderBy(o => o.CreatedAt).Take(200).ToListAsync(ct);
        if (orders.Count == 0) return;

        var prices = await scope.ServiceProvider.GetRequiredService<MarketClient>().GetBistPricesAsync(orders.Select(o => o.Symbol), ct);
        var done = 0;
        foreach (var order in orders)
        {
            // Fiyat önbellekten eski gelebilir; emirden önceki fiyat kullanılmaz.
            if (!prices.TryGetValue(order.Symbol, out var price) || !rules.CanFill(order.CreatedAt, price.UpdatedAt)) continue;
            // Her emir kendi scope'unda: bir emrin hatası diğerlerini durdurmaz, o emir sonraki turda yeniden denenir.
            await using var orderScope = scopeFactory.CreateAsyncScope();
            try
            {
                await orderScope.ServiceProvider.GetRequiredService<OrderService>().FillAsync(order, price.PriceInTry, ct);
                done++;
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                logger.LogError(ex, "Order {OrderId} could not be filled; retrying in 30 seconds", order.Id);
            }
        }
        if (done > 0) logger.LogInformation("Orders processed: {Done} of {Ready}", done, orders.Count);
    }
}
