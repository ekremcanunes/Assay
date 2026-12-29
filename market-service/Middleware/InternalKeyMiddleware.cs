using System.Security.Cryptography;
using System.Text;

namespace market_service.Middleware;

// Servis kimliği: market-service'i yalnız anahtarı bilen servisler çağırır (portfolio, payment, trading).
// /internal yolları dahil her istekte denetlenir. Anahtar boşsa her istek reddedilir.
// Kullanıcı oturumu ayrı bir sorudur; onu KratosMiddleware denetler.
public class InternalKeyMiddleware(RequestDelegate next, IConfiguration configuration, ILogger<InternalKeyMiddleware> logger)
{
    public const string HeaderName = "X-Internal-Key";

    private readonly byte[] _key = Encoding.UTF8.GetBytes(configuration["Internal:ApiKey"] ?? "");

    public async Task InvokeAsync(HttpContext context)
    {
        var given = Encoding.UTF8.GetBytes(context.Request.Headers[HeaderName].ToString());
        if (_key.Length == 0 || !CryptographicOperations.FixedTimeEquals(given, _key))
        {
            logger.LogWarning("Request rejected: internal key is missing or wrong");
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            await context.Response.WriteAsync("Unauthorized");
            return;
        }

        await next(context);
    }
}
