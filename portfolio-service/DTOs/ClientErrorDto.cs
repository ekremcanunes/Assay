using System.ComponentModel.DataAnnotations;

namespace portfolio_service.DTOs;

// Sınırlar web/src/lib/errorReporter.js ile aynı: tarayıcı metni göndermeden önce kısaltır.
public class ClientErrorDto
{
    [Required, MaxLength(300)]
    public string Message { get; set; } = string.Empty;
    [MaxLength(2000)]
    public string? Stack { get; set; }
    // Sorgu kısmı olmadan (LOGGING.md §4)
    [Required, MaxLength(200)]
    public string Path { get; set; } = string.Empty;
}
