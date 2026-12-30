using System.Text;
using System.Text.RegularExpressions;
using portfolio_service.Clients;

namespace portfolio_service.Ask;

public record VirtualPosition(string Symbol, int Quantity, int LockedQuantity, decimal AverageCost, decimal? Price, decimal? PreviousClose);
public record VirtualOrder(string Symbol, string Side, int Quantity, string Status, decimal ReservedAmount);
public record VirtualSummary(decimal RealizedProfit, decimal Commission);
public record VirtualBalance(string Currency, decimal Available, decimal Held);
public record VirtualFunding(decimal NetIn);

// Sorulan ekranın sayıları, ekrandaki yazılışıyla. Tarayıcı sayı göndermez: gelen metin değiştirilebilir ve içine talimat yazılabilir.
// Hesaplar ekrandakiyle aynıdır (web: Trading.jsx, PositionList.jsx, marketPulse.js).
public partial class ScreenNumbers(IMarketServiceClient market, VirtualMoneyClient virtualMoney, ConceptCatalog catalog)
{
    // symbol: Piyasalar'da seçili hisse. null: bu ekranın sayıları modele verilmiyor.
    public async Task<string?> ReadAsync(string screen, string? symbol, string lang, CancellationToken ct) => screen switch
    {
        "trading" when virtualMoney.Enabled => await TradingAsync(lang, ct),
        "market" => await MarketAsync(symbol, lang),
        _ => null,
    };

    private string Name(string id, string lang) => catalog.Find(id)?.In(lang).Name ?? id;

    private async Task<string> TradingAsync(string lang, CancellationToken ct)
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
            text.AppendLine($"{Name("order-fill", lang)}: {o.Symbol}, {o.Side}, {NumberText.Number(o.Quantity, 0)}"
                + (o.Side == "Buy" ? $", {Name("held-for-orders", lang)} {NumberText.Money(o.ReservedAmount)}" : ""));
        return text.ToString();
    }

    private async Task<string> MarketAsync(string? symbol, string lang)
    {
        var overview = await market.GetOverviewAsync();
        var text = new StringBuilder();
        foreach (var (code, id) in new[] { ("XU100.IS", "bist-100"), ("XU030.IS", "bist-30") })
            if (overview.Indices.FirstOrDefault(i => i.Symbol == code) is { } index)
                text.AppendLine($"{Name(id, lang)}: {NumberText.Number(index.Price)}, {Name("change-today", lang)} {NumberText.Percent(index.ChangePercent)}");
        foreach (var quote in overview.Strip)
            text.AppendLine($"{(quote.Symbol == "XAU" ? Name("gram-gold", lang) : quote.Name)}: {NumberText.Money(quote.Price)}, {NumberText.Percent(quote.ChangePercent)}");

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

    [GeneratedRegex("^[A-Z0-9]{1,10}$")]
    private static partial Regex SymbolPattern();
}
