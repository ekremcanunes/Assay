using Microsoft.AspNetCore.Mvc;
using payment_service.Clients;
using payment_service.Services;

namespace payment_service.Controllers;

// payment-gateway'in webhook bildirimi. Bu uç kimlik istemez; bu yüzden gelen gövdeye güvenilmez.
// Çağrı yalnız "bu ödemeye bak" işaretidir: sonuç gateway üzerinden sağlayıcıya sorulur ve o uygulanır.
[ApiController]
[Route("internal/payments")]
public class InternalResultsController(PaymentProcessor processor, GatewayClient gateway) : ControllerBase
{
    [HttpPost("{paymentId:guid}/result")]
    public async Task<IActionResult> Apply(Guid paymentId, CancellationToken ct)
    {
        GatewayResult result;
        try
        {
            result = await gateway.GetAsync(paymentId, ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            // Sonuç bilinmiyor: gateway 502 görür, sağlayıcı webhook'u yeniden dener; yoklama da sürer.
            return StatusCode(StatusCodes.Status502BadGateway);
        }

        await processor.ApplyAsync(result with { PaymentId = paymentId }, ct);
        return NoContent();
    }
}
