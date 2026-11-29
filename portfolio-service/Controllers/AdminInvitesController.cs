using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using portfolio_service.Services;

namespace portfolio_service.Controllers;

// Davet onayı. Dışarıya kapalı (nginx /api/admin/ → 404); iç ağdan X-Admin-Token ile çağrılır.
// KratosMiddleware bu yolu atlar; yetki yalnız buradaki anahtar kontrolüdür.
[ApiController]
[Route("api/admin/invite-requests")]
public class AdminInvitesController(InviteService invites, IOptions<InviteOptions> options,
    ILogger<AdminInvitesController> logger) : ControllerBase
{
    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, CancellationToken ct)
    {
        if (!IsAuthorized(Request.Headers["X-Admin-Token"].ToString()))
            return Unauthorized();

        ApproveResult result;
        try
        {
            result = await invites.ApproveAsync(id, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            // Kratos ya da SMTP hatası. İstisna metni loga yazılmaz (alıcı adresi içerebilir); tekrar çağrı güvenli.
            logger.LogError("Invite request {InviteRequestId} approval failed ({ErrorType})", id, ex.GetType().Name);
            return StatusCode(StatusCodes.Status502BadGateway, Error("APPROVE_FAILED", "Identity or mail step failed; retry is safe"));
        }

        return result switch
        {
            ApproveResult.Invited => Ok(new { status = "Invited" }),
            ApproveResult.AlreadyInvited => Ok(new { status = "AlreadyInvited" }),
            ApproveResult.NotFound => NotFound(Error("NOT_FOUND", "Invite request not found")),
            ApproveResult.IdentityExists => Conflict(Error("IDENTITY_EXISTS", "An identity with this email already exists")),
            _ => StatusCode(StatusCodes.Status500InternalServerError),
        };
    }

    // Sabit zamanlı karşılaştırma: anahtar karakter karakter tahmin edilemesin. Ayar boşsa hiçbir istek geçmez.
    private bool IsAuthorized(string provided)
    {
        var expected = options.Value.AdminToken;
        if (string.IsNullOrEmpty(expected) || string.IsNullOrEmpty(provided)) return false;
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(provided), Encoding.UTF8.GetBytes(expected));
    }

    private static object Error(string code, string message) => new { error = new { code, message } };
}
