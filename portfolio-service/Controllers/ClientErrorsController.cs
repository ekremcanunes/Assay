using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using portfolio_service.DTOs;
using Serilog.Context;

namespace portfolio_service.Controllers;

// Kullanıcının tarayıcısında oluşan JavaScript hatası loga yazılır. Oturum gerektirmez (KratosMiddleware bu yolu atlar).
// Seviye Warning: içeriği dışarıdan gelir, servisin kendi hatasıyla (Error) karışmamalı.
[ApiController]
[Route("api/client-errors")]
public class ClientErrorsController(ILogger<ClientErrorsController> logger) : ControllerBase
{
    [HttpPost]
    [EnableRateLimiting("client-errors")]
    [RequestSizeLimit(8 * 1024)]
    public IActionResult Create(ClientErrorDto dto)
    {
        using (LogContext.PushProperty("BrowserStack", OneLine(dto.Stack)))
            logger.LogWarning("Browser error on {PagePath}: {BrowserError}", OneLine(dto.Path), OneLine(dto.Message));
        return NoContent();
    }

    // Dışarıdan gelen metin sahte log satırı açamasın (CWE-117)
    private static string OneLine(string? value) =>
        (value ?? string.Empty).Replace("\r", string.Empty).Replace("\n", " | ");
}
