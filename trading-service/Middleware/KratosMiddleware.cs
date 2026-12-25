using System.Text.Json.Serialization;
using Serilog;
using Serilog.Context;

namespace trading_service.Middleware;

// Oturum kontrolü; portfolio-service ile aynı kural. /internal yollarını servisler çağırır, nginx dışarı açmaz.
public class KratosMiddleware(RequestDelegate next, IHttpClientFactory httpClientFactory, IConfiguration configuration,
    ILogger<KratosMiddleware> logger, IDiagnosticContext diagnosticContext)
{
    public async Task InvokeAsync(HttpContext context)
    {
        if (context.Request.Path.StartsWithSegments("/internal"))
        {
            await next(context);
            return;
        }

        var request = new HttpRequestMessage(HttpMethod.Get, $"{configuration["Kratos:BaseUrl"] ?? "http://kratos:4433"}/sessions/whoami");
        foreach (var name in new[] { "Cookie", "X-Session-Token" })
            if (context.Request.Headers[name].ToString() is { Length: > 0 } value)
                request.Headers.Add(name, value);

        string userId;
        try
        {
            using var response = await httpClientFactory.CreateClient("Kratos").SendAsync(request, context.RequestAborted);
            var session = response.IsSuccessStatusCode ? await response.Content.ReadFromJsonAsync<KratosSession>() : null;
            if (session?.Identity?.Id is null)
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                await context.Response.WriteAsync("Unauthorized");
                return;
            }
            // 2FA zorunluluğu burada uygulanır (gerekçe: portfolio-service KratosMiddleware).
            if ((configuration["Auth:RequiredAal"] ?? "highest_available") != "aal1" && session.Aal != "aal2")
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                await context.Response.WriteAsJsonAsync(new { error = "aal2_required" });
                return;
            }
            userId = session.Identity.Id;
            context.Items["UserId"] = userId;
        }
        catch (Exception ex) when (!context.RequestAborted.IsCancellationRequested)
        {
            logger.LogError(ex, "Kratos session check failed; request rejected with 503");
            context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            await context.Response.WriteAsync("Auth service unavailable");
            return;
        }

        diagnosticContext.Set("UserId", userId);
        using (LogContext.PushProperty("UserId", userId))
            await next(context);
    }
}

public record KratosSession(
    [property: JsonPropertyName("identity")] KratosIdentity? Identity,
    [property: JsonPropertyName("authenticator_assurance_level")] string? Aal);
public record KratosIdentity([property: JsonPropertyName("id")] string Id);
