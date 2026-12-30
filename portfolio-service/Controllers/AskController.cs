using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using portfolio_service.Ask;

namespace portfolio_service.Controllers;

// Screen: sorunun sorulduğu ekran. Symbol: Piyasalar'da seçili hisse.
public record AskRequest(string? Question, string? Screen, string? Symbol, string? Lang);

[ApiController]
[Route("api/ask")]
public class AskController(AskService ask, AskLimiter limiter, IOptions<AskOptions> options, ILogger<AskController> logger) : ControllerBase
{
    private static readonly string[] Screens = ["overview", "portfolio", "wallet", "market", "watchlist", "simulator", "tracking"];

    [HttpPost]
    [RequestSizeLimit(4 * 1024)]
    public async Task<ActionResult<AskAnswer>> Post(AskRequest request, CancellationToken ct)
    {
        if (!options.Value.Enabled) return Unavailable();
        var question = request.Question?.Trim() ?? string.Empty;
        if (question.Length is 0 or > AskOptions.MaxQuestionLength)
            return BadRequest(Error("VALIDATION_ERROR", "Question is empty or too long"));
        var userId = HttpContext.Items["UserId"]!.ToString()!;
        if (!limiter.TryTake(userId))
            return StatusCode(StatusCodes.Status429TooManyRequests,
                Error("ASK_LIMIT", "Daily question limit reached", new { max = options.Value.DailyLimit.ToString() }));

        try
        {
            return Ok(await ask.AskAsync(question, Screens.Contains(request.Screen) ? request.Screen! : "other",
                userId, request.Symbol, request.Lang == "en" ? "en" : "tr", ct));
        }
        catch (AskUnavailableException ex)
        {
            logger.LogError(ex, "Question could not be answered");
            return Unavailable();
        }
    }

    private ObjectResult Unavailable() =>
        StatusCode(StatusCodes.Status503ServiceUnavailable, Error("ASK_UNAVAILABLE", "Assistant is unavailable"));

    private static object Error(string code, string message, object? @params = null) => new { error = new { code, message, @params } };
}
