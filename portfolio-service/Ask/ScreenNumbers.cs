using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using portfolio_service.Clients;
using portfolio_service.Data;
using portfolio_service.Models;
using portfolio_service.Services;

namespace portfolio_service.Ask;

public record VirtualPosition(string Symbol, int Quantity, int LockedQuantity, decimal AverageCost, decimal? Price, decimal? PreviousClose);
public record VirtualOrder(string Symbol, string Side, int Quantity, string Status, decimal ReservedAmount);
public record VirtualSummary(decimal RealizedProfit, decimal Commission);
public record VirtualBalance(string Currency, decimal Available, decimal Held);
public record VirtualFunding(decimal NetIn);

// Sorulan ekranın sayıları, ekrandaki yazılışıyla. Tarayıcı sayı göndermez: gelen metin değiştirilebilir ve içine talimat yazılabilir.
// Hesaplar ekrandakiyle aynıdır (web: useAccount.js, PositionList.jsx, marketPulse.js, portfolioCategories.js, Wallet.jsx).
// Simülatör yoktur: seçimi ve hesabı tarayıcıdadır.
public partial class ScreenNumbers(IMarketServiceClient market, VirtualMoneyClient virtualMoney, IAssetService assets,
    PortfolioComparer comparer, AppDbContext db, ConceptCatalog catalog)
{
    // symbol: Piyasalar'da seçili hisse. null: bu ekranın sayıları modele verilmiyor.
    // concepts: seçilen kavramlar; pahalı hesap (varlık kıyası) yalnız sorulunca yapılır.
    public async Task<string?> ReadAsync(string screen, IReadOnlyCollection<string> concepts, string userId, string? symbol, string lang, CancellationToken ct) => screen switch
    {
        "portfolio" when virtualMoney.Enabled => await PortfolioAsync(lang, ct),
        "wallet" when virtualMoney.Enabled => await WalletAsync(lang, ct),
        "market" => await MarketAsync(symbol, lang),
        "overview" when virtualMoney.Enabled => await PortfolioAsync(lang, ct) + Quotes(await market.GetOverviewAsync(), lang),
        "tracking" => await TrackingAsync(userId, concepts.Contains("portfolio-compare"), lang),
        "watchlist" => await WatchlistAsync(userId, lang, ct),
        _ => null,
    };

    // Varlık takibi: elle tutulan kayıtlar. Sanal hesabın sayıları buraya karışmaz.
    private async Task<string> TrackingAsync(string userId, bool compare, string lang)
    {
        var holdings = await assets.GetHoldingsAsync(userId);
        var total = holdings.Sum(h => h.ValueInTry);
        var text = new StringBuilder();
        text.AppendLine($"{Name("net-worth", lang)}: {NumberText.Money(total)}");
        foreach (var (type, label) in new[] { (AssetType.Stock, lang == "en" ? "Shares" : "Hisse"), (AssetType.Currency, lang == "en" ? "Currencies" : "Döviz"), (AssetType.Gold, lang == "en" ? "Gold" : "Altın") })
        {
            var group = holdings.Where(h => h.AssetType == type).ToList();
            if (group.Count == 0) continue;
            // Yüzdesi olmayan varlık değere katılır, kâr/zarar yüzdesine katılmaz (portfolioCategories.js)
            var rated = group.Where(h => h.UnrealizedProfitLossPercent is > -100).ToList();
            var value = rated.Sum(h => h.ValueInTry);
            var cost = rated.Sum(h => h.ValueInTry / (1 + h.UnrealizedProfitLossPercent!.Value / 100));
            text.AppendLine($"{label}: {NumberText.Money(group.Sum(h => h.ValueInTry))}"
                + (total > 0 ? $"; {Name("allocation-share", lang)} %{NumberText.Number(group.Sum(h => h.ValueInTry) / total * 100, 0)}" : "")
                + $"; {Name("holding-profit", lang)} {NumberText.Percent(cost > 0 ? (value - cost) / cost * 100 : null)}");
        }
        foreach (var h in holdings.OrderByDescending(h => h.ValueInTry).Take(MaxRows))
            text.AppendLine($"{h.Symbol}: {NumberText.Quantity(h.Quantity)}; "
                + (h.PriceAvailable ? NumberText.Money(h.ValueInTry) : "—")
                + $"; {Name("holding-cost", lang)} {NumberText.Money(h.AvgCostBasis, h.Currency)}"
                + $"; {Name("holding-profit", lang)} {NumberText.SignedMoney(h.UnrealizedProfitLoss, h.Currency)} ({NumberText.Percent(h.UnrealizedProfitLossPercent)})"
                + (total > 0 && h.PriceAvailable ? $"; {Name("allocation-share", lang)} %{NumberText.Number(h.ValueInTry / total * 100, 0)}" : ""));

        if (compare)
        {
            var result = await comparer.CompareAsync(userId);
            text.AppendLine($"{Name("portfolio-compare", lang)}: {NumberText.Money(result.NetInvested)} → {NumberText.Money(result.PortfolioValue)}; "
                + string.Join("; ", result.Benchmarks.Select(b => $"{BenchmarkName(b.Key, lang)} {NumberText.Money(b.Value)}")));
        }
        return text.ToString();
    }

    private string BenchmarkName(string key, string lang) => key switch
    {
        "gold" => Name("gram-gold", lang),
        "bist100" => Name("bist-100", lang),
        _ => "USD",
    };

    private async Task<string> WalletAsync(string lang, CancellationToken ct)
    {
        var walletTask = virtualMoney.WalletAsync(ct);
        var overviewTask = market.GetOverviewAsync();
        await Task.WhenAll(walletTask, overviewTask);
        var lira = walletTask.Result.FirstOrDefault(b => b.Currency == "TRY") ?? new VirtualBalance("TRY", 0, 0);
        var dollars = walletTask.Result.FirstOrDefault(b => b.Currency == "USD")?.Available ?? 0;
        var rate = overviewTask.Result.Strip.FirstOrDefault(q => q.Symbol == "USD")?.Price;
        decimal? total = dollars == 0 ? lira.Available + lira.Held : rate is { } r ? lira.Available + lira.Held + dollars * r : null;
        return $"{Name("wallet-total", lang)}: {NumberText.Money(total)}\n{Name("available-cash", lang)}: {NumberText.Money(lira.Available)}\n"
            + $"{Name("held-for-orders", lang)}: {NumberText.Money(lira.Held)}\nUSD: {NumberText.Money(dollars, "USD")}\n{Name("usd-try", lang)}: {NumberText.Money(rate)}\n";
    }

    private async Task<string> WatchlistAsync(string userId, string lang, CancellationToken ct)
    {
        var items = await db.WatchlistItems.AsNoTracking().Where(w => w.UserId == userId)
            .OrderByDescending(w => w.CreatedAt).Take(MaxRows).ToListAsync(ct);
        if (items.Count == 0) return lang == "en" ? "The watchlist is empty" : "İzleme listesi boş";
        var prices = (await market.GetPricesAsync(items.Select(w => PriceAlert.EntryOf(w.Market, w.Symbol))))
            .GroupBy(p => PriceAlert.EntryOf(p.Market, p.Symbol)).ToDictionary(g => g.Key, g => g.First());
        var text = new StringBuilder();
        foreach (var w in items)
        {
            var price = prices.GetValueOrDefault(PriceAlert.EntryOf(w.Market, w.Symbol));
            var currency = price?.NativeCurrency is "USD" ? "USD" : "TRY";
            text.AppendLine($"{w.Symbol}: {NumberText.Money(price?.NativePrice, currency)}; "
                + $"{Name("change-today", lang)} {NumberText.Percent(price?.PreviousClose > 0 ? (price.NativePrice / price.PreviousClose - 1) * 100 : null)}; "
                + $"{Name("since-added", lang)} {NumberText.Percent(w.PriceAtAdd > 0 ? (price?.NativePrice / w.PriceAtAdd - 1) * 100 : null)} "
                + $"({NumberText.Money(w.PriceAtAdd, currency)})");
        }
        return text.ToString();
    }

    // Uzun listede en büyük (ya da en yeni) bu kadar satır gider: istek küçük kalır.
    private const int MaxRows = 25;

    private string Name(string id, string lang) => catalog.Find(id)?.In(lang).Name ?? id;

    // Portföy ve Genel bakış: sanal hesap
    private async Task<string> PortfolioAsync(string lang, CancellationToken ct)
    {
        var positionsTask = virtualMoney.PositionsAsync(ct);
        var ordersTask = virtualMoney.OrdersAsync(ct);
        var summaryTask = virtualMoney.SummaryAsync(ct);
        var walletTask = virtualMoney.WalletAsync(ct);
        var fundingTask = virtualMoney.FundingAsync(ct);
        await Task.WhenAll(positionsTask, ordersTask, summaryTask, walletTask, fundingTask);

        var positions = positionsTask.Result;
        var lira = walletTask.Result.FirstOrDefault(b => b.Currency == "TRY") ?? new VirtualBalance("TRY", 0, 0);
        var priced = positions.All(p => p.Price != null);
        decimal? shares = priced ? positions.Sum(p => p.Price!.Value * p.Quantity) : null;
        var account = shares + lira.Available + lira.Held;
        var start = fundingTask.Result.NetIn;
        var gain = account - start;

        var text = new StringBuilder();
        void Line(string id, string value) => text.AppendLine($"{Name(id, lang)}: {value}");
        Line("account-value", NumberText.Money(account));
        Line("starting-money", NumberText.Money(start)
            + (gain != null && start > 0 ? $" ({NumberText.SignedMoney(gain)}, {NumberText.Percent(gain / start * 100)})" : ""));
        Line("available-cash", NumberText.Money(lira.Available));
        Line("held-for-orders", NumberText.Money(lira.Held));
        Line("shares-value", NumberText.Money(shares));
        Line("account-change-today", NumberText.SignedMoney(positions.All(p => p.Price != null && p.PreviousClose != null)
            ? positions.Sum(p => (p.Price!.Value - p.PreviousClose!.Value) * p.Quantity) : null));
        Line("open-profit", NumberText.SignedMoney(priced ? positions.Sum(p => (p.Price!.Value - p.AverageCost) * p.Quantity) : null));
        Line("realized-profit", NumberText.SignedMoney(summaryTask.Result.RealizedProfit));
        Line("commission", NumberText.Money(summaryTask.Result.Commission));

        foreach (var p in positions)
        {
            var value = p.Price * p.Quantity;
            var parts = new List<string>
            {
                $"{NumberText.Number(p.Quantity, 0)} × {NumberText.Money(p.Price)} = {NumberText.Money(value)}",
                $"{Name("average-cost", lang)} {NumberText.Money(p.AverageCost)}",
                $"{Name("previous-close", lang)} {NumberText.Money(p.PreviousClose)}",
                $"{Name("change-today", lang)} {NumberText.Percent(p.PreviousClose > 0 ? (p.Price / p.PreviousClose - 1) * 100 : null)}",
                $"{Name("open-profit", lang)} {NumberText.SignedMoney(value - p.AverageCost * p.Quantity)} ({NumberText.Percent(p.AverageCost > 0 ? (p.Price / p.AverageCost - 1) * 100 : null)})",
            };
            if (shares > 0) parts.Add($"{Name("portfolio-share", lang)} %{NumberText.Number(value!.Value / shares.Value * 100, 0)}");
            text.AppendLine($"{p.Symbol}: {string.Join("; ", parts)}");
        }
        foreach (var o in ordersTask.Result.Where(o => o.Status is "AwaitingFunds" or "Open"))
            text.AppendLine($"{Name("order-fill", lang)}: {o.Symbol}, {(lang == "en" ? o.Side : o.Side == "Buy" ? "Alış" : "Satış")}, {NumberText.Number(o.Quantity, 0)}"
                + (o.Side == "Buy" ? $", {Name("held-for-orders", lang)} {NumberText.Money(o.ReservedAmount)}" : ""));
        return text.ToString();
    }

    // Endeksler, kurlar ve gram altın: Piyasalar ve Genel bakış'ta görünür.
    private string Quotes(MarketOverviewResponse overview, string lang)
    {
        var text = new StringBuilder();
        foreach (var (code, id) in new[] { ("XU100.IS", "bist-100"), ("XU030.IS", "bist-30") })
            if (overview.Indices.FirstOrDefault(i => i.Symbol == code) is { } index)
                text.AppendLine($"{Name(id, lang)}: {NumberText.Number(index.Price)}, {Name("change-today", lang)} {NumberText.Percent(index.ChangePercent)}");
        foreach (var quote in overview.Strip)
            text.AppendLine($"{(quote.Symbol == "XAU" ? Name("gram-gold", lang) : quote.Name)}: {NumberText.Money(quote.Price)}, {NumberText.Percent(quote.ChangePercent)}");
        return text.ToString();
    }

    private async Task<string> MarketAsync(string? symbol, string lang)
    {
        var overview = await market.GetOverviewAsync();
        var text = new StringBuilder(Quotes(overview, lang));
        await SessionsAsync(text, overview.Indices.FirstOrDefault(i => i.Symbol == "XU100.IS"), lang);

        // marketPulse.js ile aynı: ±0,05 altı "değişmedi" sayılır, ortalama eşit ağırlıklıdır.
        var changes = overview.Stocks.Where(s => s.ChangePercent != null).Select(s => s.ChangePercent!.Value).ToList();
        if (changes.Count > 0)
            text.AppendLine($"{Name("market-summary", lang)} (BIST 30): ↑ {changes.Count(c => c > 0.05m)}, = {changes.Count(c => Math.Abs(c) <= 0.05m)}, "
                + $"↓ {changes.Count(c => c < -0.05m)}, ⌀ {NumberText.Percent(changes.Average())}");

        if (symbol != null && SymbolPattern().IsMatch(symbol) && (await market.GetPricesAsync([$"BIST:{symbol}"])).FirstOrDefault() is { } s2)
            text.AppendLine($"{symbol}: {NumberText.Money(s2.PriceInTry)}; {Name("previous-close", lang)} {NumberText.Money(s2.PreviousClose)}; "
                + $"{Name("change-today", lang)} {NumberText.Percent(s2.PreviousClose > 0 ? (s2.PriceInTry / s2.PreviousClose - 1) * 100 : null)}; "
                + $"{Name("day-range", lang)} {NumberText.Money(s2.DayLow)} – {NumberText.Money(s2.DayHigh)}; "
                + $"{Name("week-52", lang)} {NumberText.Money(s2.Week52Low)} – {NumberText.Money(s2.Week52High)}");
        return text.ToString();
    }

    private static readonly TimeSpan TurkeyOffset = TimeSpan.FromHours(3);
    private static readonly (string Symbol, string Name)[] Exchanges =
        [("^IXIC", "NASDAQ, NYSE"), ("^FTSE", "London"), ("^GDAXI", "Frankfurt"), ("^N225", "Tokyo"), ("^HSI", "Hong Kong")];

    // Borsalar şu an açık mı? Günün gerçek seansı kaynaktan gelir (tatil, yarım gün ve yaz saati dahil); hüküm anlık saatle verilir.
    // Genel saatler katalogdadır; bu satırlar "şu an açık mı" sorusu içindir. Dünya endeksleri okunamazsa yalnız BIST yazılır.
    private async Task SessionsAsync(StringBuilder text, MarketQuoteResponse? bist, string lang)
    {
        var rows = new List<(string Name, MarketQuoteResponse? Quote)> { ("BIST", bist) };
        try
        {
            var world = await market.GetWorldIndicesAsync();
            rows.AddRange(Exchanges.Select(e => (e.Name, world.FirstOrDefault(q => q.Symbol == e.Symbol))));
        }
        catch (HttpRequestException) { /* Dünya endeksleri olmadan da cevap verilir */ }

        var now = DateTimeOffset.UtcNow;
        string Hour(DateTimeOffset t) => t.ToOffset(TurkeyOffset).ToString(lang == "en" ? "HH':'mm" : "HH'.'mm");
        text.AppendLine(lang == "en" ? $"Time now in Türkiye: {Hour(now)}" : $"Türkiye'de saat: {Hour(now)}");
        foreach (var (name, quote) in rows)
            if (quote is { SessionStart: { } start, SessionEnd: { } end })
            {
                var open = now >= start && now < end;
                text.AppendLine(lang == "en"
                    ? $"{name} is {(open ? "open" : "closed")} now; its latest session in Türkiye time: {Hour(start)}–{Hour(end)}"
                    : $"{name} şu an {(open ? "açık" : "kapalı")}; Türkiye saatiyle son seansı: {Hour(start)}–{Hour(end)}");
            }
    }

    [GeneratedRegex("^[A-Z0-9]{1,10}$")]
    private static partial Regex SymbolPattern();
}
