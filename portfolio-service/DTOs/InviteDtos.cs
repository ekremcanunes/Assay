namespace portfolio_service.DTOs;

// "Davet iste" formu. Website görünmez tuzak alandır: insan boş bırakır, bot doldurur.
public class CreateInviteRequestDto
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Note { get; set; }
    public bool Consent { get; set; }
    public string? Website { get; set; }
}
