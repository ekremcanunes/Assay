namespace portfolio_service.Models;

public enum InviteStatus { Pending, Invited }

// Kayıt yalnız davetle: landing'deki "Davet iste" formundan gelen istek. Onaylanınca Kratos'ta kimlik açılır.
public class InviteRequest
{
    public Guid Id { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    // Küçük harf ve kırpılmış saklanır (InviteService normalize eder).
    public string Email { get; set; } = string.Empty;
    public string? Note { get; set; }
    // Formdaki KVKK onayının verildiği an; Kratos kimliğindeki consent=true bu onaya dayanır.
    public DateTime ConsentAt { get; set; }
    public InviteStatus Status { get; set; } = InviteStatus.Pending;
    public DateTime CreatedAt { get; set; }
    public DateTime? InvitedAt { get; set; }
    // Onayda açılan Kratos kimliği. Dolu ama Status hâlâ Pending ise davet maili gönderilememiştir.
    public string? IdentityId { get; set; }
}
