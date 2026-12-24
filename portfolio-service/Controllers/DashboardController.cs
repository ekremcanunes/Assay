using Microsoft.AspNetCore.Mvc;
using portfolio_service.DTOs;
using portfolio_service.Services;

namespace portfolio_service.Controllers;

[ApiController]
[Route("api/dashboard")]
public class DashboardController(IAssetService assetService, PortfolioComparer comparer) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> GetDashboard()
    {
        var userId = HttpContext.Items["UserId"]?.ToString()!;
        return Ok(await assetService.GetDashboardAsync(userId));
    }

    // Portföy, aynı parayla alınmış altın, dolar ve BIST 100 ile kıyaslanır.
    [HttpGet("compare")]
    public async Task<ActionResult<PortfolioComparisonDto>> Compare()
    {
        var userId = HttpContext.Items["UserId"]?.ToString()!;
        return Ok(await comparer.CompareAsync(userId));
    }
}
