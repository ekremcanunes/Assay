using Microsoft.AspNetCore.Mvc;
using payment_service.Clients;
using payment_service.Services;

namespace payment_service.Controllers;

// payment-gateway'in ilettiği webhook sonucu. Yalnız iç ağdan ulaşılır; imzayı gateway doğrulamıştır.
[ApiController]
[Route("internal/payments")]
public class InternalResultsController(PaymentProcessor processor) : ControllerBase
{
    [HttpPost("{paymentId:guid}/result")]
    public async Task<IActionResult> Apply(Guid paymentId, GatewayResult result, CancellationToken ct)
    {
        await processor.ApplyAsync(result with { PaymentId = paymentId }, ct);
        return NoContent();
    }
}
