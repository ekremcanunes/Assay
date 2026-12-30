using System.Globalization;

namespace portfolio_service.Ask;

// Sayıların ekrandaki yazılışı (web/src/lib/format.js ile aynı): binlik nokta, ondalık virgül, simge önde.
public static class NumberText
{
    private static readonly NumberFormatInfo Format = new() { NumberGroupSeparator = ".", NumberDecimalSeparator = ",", NumberGroupSizes = [3] };

    public static string Number(decimal value, int digits = 2) =>
        Math.Round(value, digits, MidpointRounding.AwayFromZero).ToString($"N{digits}", Format);

    public static string Money(decimal? value) => value is { } v ? $"{(v < 0 ? "−" : "")}₺{Number(Math.Abs(v))}" : "—";

    public static string SignedMoney(decimal? value) => value is { } v ? Sign(v) + $"₺{Number(Math.Abs(v))}" : "—";

    public static string Percent(decimal? value) => value is { } v ? Sign(Math.Round(v, 2)) + $"%{Number(Math.Abs(v))}" : "—";

    private static string Sign(decimal v) => v > 0 ? "+" : v < 0 ? "−" : "";
}
