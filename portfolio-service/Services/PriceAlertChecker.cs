using System.Diagnostics;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.Models;

namespace portfolio_service.Services;

// Bekleyen alarmları güncel fiyatla karşılaştırır; ulaşanı kapatır ve e-posta gönderir (tek çalışma).
// Loga e-posta, hedef fiyat ve kullanıcı yazılmaz (LOGGING.md §4).
public class PriceAlertChecker(AppDbContext db, IMarketServiceClient marketClient, IKratosAdminClient kratosAdmin,
    IMailSender mail, IOptions<InviteOptions> appOptions, ILogger<PriceAlertChecker> logger)
{
    // Gönderilemeyen e-posta bu süre boyunca her çalışmada yeniden denenir.
    private static readonly TimeSpan RetryWindow = TimeSpan.FromHours(24);
    private static readonly TimeSpan IstanbulOffset = TimeSpan.FromHours(3);
    private static readonly NumberFormatInfo TrNumbers = new() { NumberDecimalSeparator = ",", NumberGroupSeparator = "." };

    public async Task RunAsync(CancellationToken ct)
    {
        var watch = Stopwatch.StartNew();
        var bistOpen = IsBistOpen(DateTime.UtcNow);
        var waiting = await db.PriceAlerts.AsNoTracking()
            .Where(a => a.TriggeredAt == null && (bistOpen || a.Market != "BIST"))
            .ToListAsync(ct);

        var triggered = waiting.Count > 0 ? await TriggerAsync(waiting, ct) : 0;
        var (sent, failed) = await NotifyAsync(ct);

        if (waiting.Count > 0 || sent > 0 || failed > 0)
            logger.LogInformation("Price alerts checked: {Checked} waiting, {Triggered} triggered, {Sent} mails sent, {Failed} failed in {ElapsedMs} ms",
                waiting.Count, triggered, sent, failed, watch.ElapsedMilliseconds);
    }

    private async Task<int> TriggerAsync(List<PriceAlert> waiting, CancellationToken ct)
    {
        var entries = waiting.Select(a => PriceAlert.EntryOf(a.Market, a.Symbol)).Distinct();
        var prices = (await marketClient.GetPricesInternalAsync(entries))
            .GroupBy(p => PriceAlert.EntryOf(p.Market, p.Symbol))
            .ToDictionary(g => g.Key, g => g.First().NativePrice);

        var triggered = 0;
        foreach (var alert in waiting)
        {
            if (prices.GetValueOrDefault(PriceAlert.EntryOf(alert.Market, alert.Symbol)) is not { } price || !alert.IsReached(price)) continue;
            // Koşullu güncelleme: servisin iki kopyası aynı anda çalışırsa alarmı yalnız biri kapatır.
            triggered += await db.PriceAlerts.Where(a => a.Id == alert.Id && a.TriggeredAt == null)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(a => a.TriggeredAt, DateTime.UtcNow)
                    .SetProperty(a => a.TriggeredPrice, price), ct);
        }
        return triggered;
    }

    private async Task<(int Sent, int Failed)> NotifyAsync(CancellationToken ct)
    {
        var since = DateTime.UtcNow - RetryWindow;
        var pending = await db.PriceAlerts.Where(a => a.TriggeredAt > since && a.NotifiedAt == null).ToListAsync(ct);

        var sent = 0;
        var errors = new List<string>();
        foreach (var alert in pending)
        {
            try
            {
                // Hesap silinmişse gönderilecek kimse yok; yeniden denenmesin diye kapatılır.
                if (await kratosAdmin.GetEmailAsync(alert.UserId, ct) is { Length: > 0 } email)
                {
                    await mail.SendAsync(email, $"Assay · {Title(alert)} hedef fiyata ulaştı", Body(alert), ct);
                    sent++;
                }
                alert.NotifiedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                // İstisna metni yazılmaz: SMTP hatası alıcı adresini içerebilir (LOGGING.md §4).
                errors.Add(ex.GetType().Name);
            }
        }
        if (errors.Count > 0)
            logger.LogWarning("{Count} price alert mails failed and will be retried ({ErrorTypes})",
                errors.Count, string.Join(", ", errors.Distinct()));
        return (sent, errors.Count);
    }

    private string Body(PriceAlert a) =>
        $"""
        {Title(a)} hedefine ulaştı.

        Hedef: {Money(a.TargetPrice, a.Currency)} {(a.Direction == AlertDirection.Above ? "ve üstü" : "ve altı")}
        Fiyat: {Money(a.TriggeredPrice ?? 0, a.Currency)}
        Alarm kurulurken: {Money(a.PriceAtCreate, a.Currency)}

        Fiyatlar gecikmeli olabilir. Bu alarm kapandı; yenisini kurmak için:
        {appOptions.Value.AppUrl.TrimEnd('/')}/watchlist

        Bu e-posta yatırım tavsiyesi değildir.
        """;

    private static string Title(PriceAlert a) => a.AssetType switch
    {
        AssetType.Gold => "Gram altın",
        AssetType.Currency => $"{a.Symbol}/TRY",
        _ => a.Symbol,
    };

    private static string Money(decimal value, string currency) =>
        $"{value.ToString("#,##0.00", TrNumbers)} {(currency == "USD" ? "$" : "₺")}";

    // Borsa kapalıyken BIST fiyatı değişmez, boşuna sorulmaz. Pay: kapanış seansı + 15 dk veri gecikmesi.
    private static bool IsBistOpen(DateTime utcNow)
    {
        var now = utcNow + IstanbulOffset;
        return now.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday)
            && now.TimeOfDay >= new TimeSpan(9, 50, 0) && now.TimeOfDay <= new TimeSpan(18, 30, 0);
    }
}
