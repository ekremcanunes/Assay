using System.Globalization;

namespace portfolio_service.Ask;

// Sayıların ekrandaki yazılışı (web/src/lib/format.js ile aynı): binlik nokta, ondalık virgül, simge önde.
public static class NumberText
{
    private static readonly NumberFormatInfo Format = new() { NumberGroupSeparator = ".", NumberDecimalSeparator = ",", NumberGroupSizes = [3] };

    public static string Number(decimal value, int digits = 2) =>
        Math.Round(value, digits, MidpointRounding.AwayFromZero).ToString($"N{digits}", Format);

    // Miktar: gereksiz sıfır yazılmaz (2,5 gram; 100 adet)
    public static string Quantity(decimal value) => value.ToString("#,##0.########", Format);

    public static string Money(decimal? value, string currency = "TRY") =>
        value is { } v ? $"{(v < 0 ? "−" : "")}{Symbol(currency)}{Number(Math.Abs(v))}" : "—";

    public static string SignedMoney(decimal? value, string currency = "TRY") =>
        value is { } v ? Sign(v) + $"{Symbol(currency)}{Number(Math.Abs(v))}" : "—";

    private static string Symbol(string currency) => currency == "USD" ? "$" : "₺";

    public static string Percent(decimal? value) => value is { } v ? Sign(Math.Round(v, 2)) + $"%{Number(Math.Abs(v))}" : "—";

    private static string Sign(decimal v) => v > 0 ? "+" : v < 0 ? "−" : "";
}
