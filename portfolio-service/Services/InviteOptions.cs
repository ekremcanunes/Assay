namespace portfolio_service.Services;

// Davet akışı ayarları (bölüm "Invite"). Değerler .env'den gelir, repoya yazılmaz.
public class InviteOptions
{
    // Yeni davet isteği bildirimi bu adrese gider.
    public string OwnerEmail { get; set; } = string.Empty;
    // Onay ucunun X-Admin-Token beklediği değer. Boşsa onay ucu her isteği reddeder.
    public string AdminToken { get; set; } = string.Empty;
    // Davet mailindeki bağlantının tabanı (ör. https://assay.com.tr).
    public string AppUrl { get; set; } = "http://localhost";
}

// SMTP ayarları (bölüm "Smtp"). Dev: Mailpit; prod: Kratos'un kullandığı Resend SMTP.
public class SmtpOptions
{
    public string Host { get; set; } = "mailpit";
    public int Port { get; set; } = 1025;
    public bool UseTls { get; set; }
    public string? User { get; set; }
    public string? Password { get; set; }
    public string From { get; set; } = "no-reply@assay.com.tr";
    public string FromName { get; set; } = "Assay";
}
