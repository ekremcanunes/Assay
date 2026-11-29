using System.Net.Mail;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.DTOs;
using portfolio_service.Models;

namespace portfolio_service.Services;

public enum ApproveResult { Invited, NotFound, AlreadyInvited, IdentityExists }

// Kayıt yalnız davetle: istek kaydı + sahibe bildirim; onayda Kratos kimliği + davet maili.
// Log'a e-posta yazılmaz, yalnız istek Id'si (LOGGING.md).
public class InviteService(AppDbContext db, IMailSender mail, IKratosAdminClient kratosAdmin,
    IOptions<InviteOptions> options, ILogger<InviteService> logger)
{
    // Doğrulama hatasında ArgumentException (mesaj teşhis için, İngilizce) atar.
    public async Task CreateAsync(CreateInviteRequestDto dto, CancellationToken ct = default)
    {
        if (!string.IsNullOrEmpty(dto.Website)) return;

        var first = dto.FirstName.Trim();
        var last = dto.LastName.Trim();
        var email = dto.Email.Trim().ToLowerInvariant();
        var note = string.IsNullOrWhiteSpace(dto.Note) ? null : dto.Note.Trim();

        if (first.Length is < 1 or > 50 || last.Length is < 1 or > 50)
            throw new ArgumentException("First and last name must be 1-50 characters");
        if (email.Length > 320 || !IsEmail(email))
            throw new ArgumentException("Email is invalid");
        if (note is { Length: > 500 })
            throw new ArgumentException("Note must be at most 500 characters");
        if (!dto.Consent)
            throw new ArgumentException("Consent is required");

        // Bekleyen istek varsa sessizce dön: aynı cevap, e-postanın kayıtlı olup olmadığı dışarı sızmaz.
        if (await db.InviteRequests.AnyAsync(r => r.Email == email && r.Status == InviteStatus.Pending, ct))
            return;

        var now = DateTime.UtcNow;
        var request = new InviteRequest
        {
            Id = Guid.NewGuid(),
            FirstName = first,
            LastName = last,
            Email = email,
            Note = note,
            ConsentAt = now,
            CreatedAt = now,
        };
        db.InviteRequests.Add(request);
        await db.SaveChangesAsync(ct);

        // Bildirim düşerse istek yine kayıtlı kalır; sahibi DB'den görebilir.
        try
        {
            await mail.SendAsync(options.Value.OwnerEmail, "Assay · yeni davet isteği",
                $"""
                Yeni davet isteği geldi.

                Ad soyad: {first} {last}
                E-posta: {email}
                Not: {note ?? "-"}

                İstek no: {request.Id}
                """, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            // İstisna metni loga yazılmaz: SMTP hataları alıcı adresini içerebilir (LOGGING.md). Yalnız tür ve Id.
            logger.LogError("Invite request {InviteRequestId} saved but owner notification failed ({ErrorType})",
                request.Id, ex.GetType().Name);
        }
    }

    // Yarıda kalırsa tekrar çağrılabilir: kimlik açıldıysa yeniden açılmaz, yalnız davet maili yeniden denenir.
    public async Task<ApproveResult> ApproveAsync(Guid id, CancellationToken ct = default)
    {
        var request = await db.InviteRequests.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (request is null) return ApproveResult.NotFound;
        if (request.Status == InviteStatus.Invited) return ApproveResult.AlreadyInvited;

        if (request.IdentityId is null)
        {
            try
            {
                request.IdentityId = await kratosAdmin.CreateIdentityAsync(request, ct);
            }
            catch (KratosIdentityExistsException)
            {
                return ApproveResult.IdentityExists;
            }
            await db.SaveChangesAsync(ct);
        }

        // Mail düşerse istisna yukarı çıkar; IdentityId kayıtlı olduğu için tekrar çağrı yalnız maili dener.
        await mail.SendAsync(request.Email, "Assay'a davet edildin",
            $"""
            Merhaba {request.FirstName},

            Assay'ı keşfetmen için hesabın açıldı.

            Şifreni belirlemek için şu adrese git:
            {options.Value.AppUrl.TrimEnd('/')}/recovery

            E-posta adresini yaz, gelen kodu gir ve şifreni belirle. Sonra giriş yapabilirsin.
            """, ct);

        request.Status = InviteStatus.Invited;
        request.InvitedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Invite request {InviteRequestId} approved", request.Id);
        return ApproveResult.Invited;
    }

    private static bool IsEmail(string value) =>
        MailAddress.TryCreate(value, out var address) && address.Address == value;
}
