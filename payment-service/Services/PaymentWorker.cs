using payment_service.Common;

namespace payment_service.Services;

// Yeni ödeme var; PaymentWorker bekler.
public class PaymentSignal : WorkSignal;

public class PaymentWorker(IServiceScopeFactory scopeFactory, PaymentSignal signal, ILogger<PaymentWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var wait = TimeSpan.Zero;
        try
        {
            while (true)
            {
                await signal.WaitAsync(wait, stoppingToken);
                try
                {
                    await using var scope = scopeFactory.CreateAsyncScope();
                    var open = await scope.ServiceProvider.GetRequiredService<PaymentProcessor>().RunAsync(stoppingToken);
                    wait = TimeSpan.FromSeconds(open ? 2 : 300);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(ex, "Payment run failed; retrying in 10 seconds");
                    wait = TimeSpan.FromSeconds(10);
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Servis kapanıyor
        }
    }
}
