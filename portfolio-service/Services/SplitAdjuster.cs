using Microsoft.EntityFrameworkCore;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.Models;

namespace portfolio_service.Services;

// Hisse bölünmesini (BIST'te bedelsiz) portföye uygular: adet artar, ortalama maliyet aynı oranda düşer,
// toplam maliyet değişmez. Portföy okunurken çalışır; market-service kullanıcı oturumu istediği için
// arka plan işi olamaz.
//
// Emin olunmayan kayda dokunulmaz, varlık uyarıyla gösterilir. Emin olma koşulları ResolveAsync'te.
public class SplitAdjuster(AppDbContext db, IMarketServiceClient marketClient, ILogger<SplitAdjuster> logger)
{
    // Girilen fiyat ile o günün kapanışı arasında kabul edilen en büyük oran (gün içi oynaklık payı)
    private const double PriceTolerance = 1.15;

    private enum Units { Old, New, Unknown }

    // Splits: işlemden sonra olan ve henüz bakılmamış bölünmeler. Applied: bunlardan işlemin adedini değiştirenler.
    private class PendingTrade(Transaction trade, List<StockSplitResponse> splits)
    {
        public Transaction Trade { get; } = trade;
        public List<StockSplitResponse> Splits { get; } = splits;
        public List<StockSplitResponse> Applied { get; set; } = [];
    }

    // UTC an → İstanbul'daki gün (Türkiye UTC+3'te sabit; market-service MarketClock ile aynı)
    public static DateOnly MarketDay(DateTime utc) => DateOnly.FromDateTime(utc.AddHours(3));

    // Dönen sözlük: düzeltilemeyen varlık → kullanıcının kontrol etmesi gereken bölünmenin günü
    public async Task<Dictionary<Guid, DateOnly>> ApplyAsync(IReadOnlyCollection<Asset> assets)
    {
        var unresolved = new Dictionary<Guid, DateOnly>();

        var stocks = assets.Where(a => a.AssetType == AssetType.Stock && a.Market.Length > 0).ToList();
        if (stocks.Count == 0) return unresolved;

        List<StockSplitResponse> splits;
        try
        {
            splits = await marketClient.GetSplitsAsync(stocks.Select(a => $"{a.Market}:{a.Symbol}"));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            // Portföy yine gösterilir; bölünme bir sonraki açılışta uygulanır
            logger.LogWarning(ex, "Bölünme bilgisi alınamadı; adetler düzeltilmeden gösteriliyor");
            return unresolved;
        }

        var splitsOf = splits.ToLookup(s => (s.Market, s.Symbol));
        stocks = stocks.Where(a => splitsOf.Contains((a.Market, a.Symbol))).ToList();
        if (stocks.Count == 0) return unresolved;

        var ids = stocks.Select(a => a.Id).ToList();
        var transactionsOf = (await db.Transactions
            .Where(t => t.AssetId != null && ids.Contains(t.AssetId.Value))
            .ToListAsync()).ToLookup(t => t.AssetId);

        var appliedCount = 0;
        foreach (var asset in stocks)
        {
            var transactions = transactionsOf[asset.Id].ToList();
            var pending = transactions
                .Where(t => t.Type != TransactionType.AssetSplit)
                .Select(t => new PendingTrade(t, splitsOf[(asset.Market, asset.Symbol)]
                    .Where(s => s.Date > (t.SplitsHandledUntil ?? MarketDay(t.Date)))
                    .OrderBy(s => s.Date)
                    .ToList()))
                .Where(p => p.Splits.Count > 0)
                .ToList();
            if (pending.Count == 0) continue;

            if (await ResolveAsync(asset, transactions, pending))
                appliedCount += Apply(asset, pending);
            else
                unresolved[asset.Id] = pending.Max(p => p.Splits[^1].Date);
        }

        if (!db.ChangeTracker.HasChanges()) return unresolved;

        try
        {
            await db.SaveChangesAsync();
            if (appliedCount > 0) logger.LogInformation("{Count} hisse bölünmesi portföye uygulandı", appliedCount);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Genel Bakış portföyü aynı anda iki istekle okur. Diğer istek bölünmeyi önce yazdı
            // (SplitsHandledUntil değişti); bu isteğin değişikliği tümüyle geri alındı, güncel hal okunur.
            foreach (var entry in db.ChangeTracker.Entries().ToList())
            {
                if (entry.State == EntityState.Added) entry.State = EntityState.Detached;
                else await entry.ReloadAsync();
            }
        }

        return unresolved;
    }

    // Her işlemin hangi bölünmelerden etkilendiğini (Applied) belirler. false: emin olunamadı, kayda dokunulmaz.
    private async Task<bool> ResolveAsync(Asset asset, List<Transaction> transactions, List<PendingTrade> pending)
    {
        // Yahoo'nun oranı kendi fiyat serisiyle tutmuyor
        if (pending.Any(p => p.Splits.Any(s => !s.Reliable))) return false;

        // Adet elle değiştirilmiş; bölünme elle işlenmiş olabilir
        if (transactions.Sum(SignedQuantity) != asset.Quantity) return false;

        foreach (var p in pending)
        {
            // Bölünmeden önce girilen kayıt kesin olarak eski adetledir. Soru yalnız, bölünmeden sonra
            // geçmiş tarihle girilen kayıtta var.
            var enteredOn = MarketDay(p.Trade.CreatedAt);
            var beforeEntry = p.Splits.Where(s => s.Date <= enteredOn).ToList();
            if (beforeEntry.Count == 0)
            {
                p.Applied = p.Splits;
                continue;
            }

            // Böyle bir satışın kâr/zararı da yanlış ortalamayla yazılmıştır
            if (p.Trade.Type == TransactionType.AssetSell) return false;

            var units = await UnitsOfAsync(p.Trade, beforeEntry);
            if (units == Units.Unknown) return false;
            p.Applied = units == Units.Old ? p.Splits : p.Splits.Except(beforeEntry).ToList();
        }

        // Bölünme uygulanmadan önce yeni adetle satış yapılmışsa ortalama maliyet ve o satışın kâr/zararı yanlıştır
        return !transactions.Any(t => t.Type == TransactionType.AssetSell
            && pending.Any(p => t.CreatedAt > p.Trade.CreatedAt && p.Applied.Any(s => MarketDay(t.Date) >= s.Date)));
    }

    // Alım eski adetle mi girilmiş? Fiyat söyler: o günün gerçek fiyatına yakınsa eski, bölünmüş karşılığına yakınsa yeni.
    private async Task<Units> UnitsOfAsync(Transaction buy, List<StockSplitResponse> splits)
    {
        decimal? dayPrice = null;
        try
        {
            var price = await marketClient.GetPriceOnAsync(buy.Market, buy.Symbol ?? string.Empty, "Stock",
                MarketDay(buy.Date).ToString("yyyy-MM-dd"));
            if (price.Available) dayPrice = buy.Currency == "USD" ? price.PriceInUsd : price.PriceInTry;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(ex, "Bölünme kontrolü için geçmiş fiyat alınamadı");
        }

        if (dayPrice is not > 0 || buy.UnitPrice is not > 0) return Units.Unknown;

        var ratio = splits.Aggregate(1m, (factor, s) => factor * s.Ratio);
        var toOld = Distance(buy.UnitPrice.Value, dayPrice.Value);
        var toNew = Distance(buy.UnitPrice.Value, dayPrice.Value / ratio);

        // İkisine de uzak ya da küçük oranda ikisine de yakın fiyat bir şey söylemez
        var (near, far) = toOld <= toNew ? (toOld, toNew) : (toNew, toOld);
        if (near > Math.Log(PriceTolerance) || near * 2 > far) return Units.Unknown;

        if (toOld <= toNew) return Units.Old;

        // Bu düzeltmeden önce form bölünmüş fiyatı kendisi dolduruyordu; o kayıtlarda fiyat adedi anlatmaz
        return buy.PriceSource == PriceSource.Manual ? Units.New : Units.Unknown;
    }

    // Oransal uzaklık: iki kat pahalı ile yarı fiyat aynı uzaklıktadır
    private static double Distance(decimal a, decimal b) => Math.Abs(Math.Log((double)(a / b)));

    private int Apply(Asset asset, List<PendingTrade> pending)
    {
        var count = 0;
        foreach (var split in pending.SelectMany(p => p.Splits).Distinct().OrderBy(s => s.Date))
        {
            var affected = pending.Where(p => p.Applied.Contains(split)).Select(p => p.Trade).ToList();
            var before = affected.Sum(t => SignedQuantity(t) * t.SplitFactor);

            foreach (var trade in affected) trade.SplitFactor *= split.Ratio;
            foreach (var p in pending.Where(p => p.Splits.Contains(split))) p.Trade.SplitsHandledUntil = split.Date;

            var added = Math.Round(before * (split.Ratio - 1), 8);
            if (added == 0) continue;

            if (asset.AvgCostBasis is { } avg)
                asset.AvgCostBasis = Math.Round(asset.Quantity * avg / (asset.Quantity + added), 8);
            asset.Quantity += added;

            db.Transactions.Add(new Transaction
            {
                Id = Guid.NewGuid(),
                UserId = asset.UserId,
                Type = TransactionType.AssetSplit,
                Amount = 0,
                Currency = asset.Currency,
                Category = asset.AssetType.ToString(),
                Symbol = asset.Symbol,
                Market = asset.Market,
                Quantity = added,
                SplitFactor = split.Ratio,
                Description = $"{asset.Symbol} bölünme: {before:0.####} → {before + added:0.####}",
                Date = split.Date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
                AssetId = asset.Id
            });
            count++;
        }
        return count;
    }

    private static decimal SignedQuantity(Transaction t) =>
        t.Type == TransactionType.AssetSell ? -(t.Quantity ?? 0) : t.Quantity ?? 0;
}
