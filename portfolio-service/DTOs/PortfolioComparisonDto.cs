namespace portfolio_service.DTOs;

// "Aynı günlerde aynı parayla başka bir şey alsaydım?" Tutarlar TL.
public class PortfolioComparisonDto
{
    // Alımlar − satışlar
    public decimal NetInvested { get; set; }
    public decimal PortfolioValue { get; set; }
    public List<BenchmarkValueDto> Benchmarks { get; set; } = new();
    // Hesaba katılamayan varlıklar: geçmişi bugünkü adediyle tutmuyor ya da fiyatı yok.
    public List<string> Excluded { get; set; } = new();
}

// Value null: seri alınamadı ya da satışlar bu varlığın değerini aştı (kıyas anlamsız).
public record BenchmarkValueDto(string Key, decimal? Value);
