using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using portfolio_service.DTOs;
using portfolio_service.Services;

namespace portfolio_service.Controllers;

// "Davet iste" formu. Oturum gerektirmez (KratosMiddleware bu yolu atlar); IP başına saatte 5 istek.
[ApiController]
[Route("api/invite-requests")]
public class InviteRequestsController(InviteService invites) : ControllerBase
{
    [HttpPost]
    [EnableRateLimiting("invite")]
    public async Task<IActionResult> Create(CreateInviteRequestDto dto, CancellationToken ct)
    {
        try
        {
            await invites.CreateAsync(dto, ct);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = new { code = "VALIDATION_ERROR", message = ex.Message } });
        }
        return Accepted();
    }
}
