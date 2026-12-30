using Microsoft.AspNetCore.Mvc;
using portfolio_service.DTOs;
using portfolio_service.Services;

namespace portfolio_service.Controllers;

[ApiController]
[Route("api/dashboard")]
public class DashboardController(PortfolioComparer comparer) : ControllerBase
{
    // Varlık takibi'ndeki kayıtlar, aynı parayla alınmış altın, dolar ve BIST 100 ile kıyaslanır.
    [HttpGet("compare")]
    public async Task<ActionResult<PortfolioComparisonDto>> Compare()
    {
        var userId = HttpContext.Items["UserId"]?.ToString()!;
        return Ok(await comparer.CompareAsync(userId));
    }
}
