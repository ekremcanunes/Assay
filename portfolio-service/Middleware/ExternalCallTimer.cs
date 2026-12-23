namespace portfolio_service.Middleware;

// HttpClient çağrısının süresini, çağrıyı başlatan isteğin RequestStats'ına yazar.
public class ExternalCallTimer(string target, IHttpContextAccessor httpContextAccessor) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        // Arka plan işinde HTTP isteği yoktur; ölçülecek istek satırı da yoktur.
        var stats = httpContextAccessor.HttpContext?.RequestServices.GetService<RequestStats>();
        if (stats is null) return await base.SendAsync(request, ct);

        stats.CallStarted(target);
        try
        {
            return await base.SendAsync(request, ct);
        }
        finally
        {
            stats.CallFinished(target);
        }
    }
}
