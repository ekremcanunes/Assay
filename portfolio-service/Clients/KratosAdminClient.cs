using System.Net;
using System.Text.Json.Serialization;
using portfolio_service.Models;

namespace portfolio_service.Clients;

public interface IKratosAdminClient
{
    // Davet edilen kişi için şifresiz kimlik açar; kimlik id'sini döner.
    Task<string> CreateIdentityAsync(InviteRequest request, CancellationToken ct = default);

    // Kullanıcının güncel e-postası; kimlik silinmişse null. E-posta kendi veritabanımıza kopyalanmaz.
    Task<string?> GetEmailAsync(string identityId, CancellationToken ct = default);
}

// Aynı e-postayla kimlik zaten var (Kratos 409).
public class KratosIdentityExistsException : Exception;

// Kratos Admin API (yalnız iç ağ, :4434). Kendi kendine kayıt kapalı; hesaplar yalnız buradan açılır.
public class KratosAdminClient(HttpClient httpClient) : IKratosAdminClient
{
    public async Task<string> CreateIdentityAsync(InviteRequest request, CancellationToken ct = default)
    {
        var body = new
        {
            schema_id = "default",
            state = "active",
            traits = new
            {
                email = request.Email,
                name = new { first = request.FirstName, last = request.LastName },
                consent = true,
            },
            // Davetli e-postasına gelen kurtarma koduyla şifresini koyacak; adres sahipliği orada kanıtlanır.
            verifiable_addresses = new[]
            {
                new { value = request.Email, via = "email", verified = true, status = "completed" },
            },
        };

        using var response = await httpClient.PostAsJsonAsync("/admin/identities", body, ct);
        if (response.StatusCode == HttpStatusCode.Conflict)
            throw new KratosIdentityExistsException();
        response.EnsureSuccessStatusCode();

        var created = await response.Content.ReadFromJsonAsync<CreatedIdentity>(ct);
        return created?.Id ?? throw new HttpRequestException("Kratos identity response has no id");
    }

    public async Task<string?> GetEmailAsync(string identityId, CancellationToken ct = default)
    {
        using var response = await httpClient.GetAsync($"/admin/identities/{Uri.EscapeDataString(identityId)}", ct);
        if (response.StatusCode == HttpStatusCode.NotFound) return null;
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<IdentityWithTraits>(ct))?.Traits?.Email;
    }

    private sealed record IdentityWithTraits([property: JsonPropertyName("traits")] IdentityTraits? Traits);
    private sealed record IdentityTraits([property: JsonPropertyName("email")] string? Email);

    private sealed class CreatedIdentity
    {
        [JsonPropertyName("id")] public string? Id { get; set; }
    }
}
