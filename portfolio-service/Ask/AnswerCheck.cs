using System.Text.RegularExpressions;

namespace portfolio_service.Ask;

// Modelin cevabı gösterilmeden önce denetlenir (PLATFORM-ROADMAP §4.5). Sorun varsa nedeni, yoksa null döner.
public static partial class AnswerCheck
{
    // sources: modele verilen her metin (tanımlar, ekranın sayıları, soru).
    public static string? Problem(string answer, params string?[] sources)
    {
        if (string.IsNullOrWhiteSpace(answer)) return "empty";
        if (Directive().IsMatch(answer)) return "directive";
        if (Provider().IsMatch(answer)) return "provider";

        var known = sources.Where(s => s != null).SelectMany(s => Numbers().Matches(s!)).Select(m => m.Groups["n"].Value).ToHashSet();
        // Endeks adındaki sayı (BIST 100) veri değildir
        foreach (Match match in Numbers().Matches(IndexName().Replace(answer, "BIST")))
        {
            var number = match.Groups["n"].Value;
            if (known.Contains(number)) continue;
            // Çıplak küçük tam sayı ("iki neden", "1 ay") veri değildir; simgeli sayı her zaman kaynakta olmalıdır.
            if (!match.Groups["unit"].Success && !match.Groups["after"].Success && int.TryParse(number, out var n) && n <= 12) continue;
            return "number";
        }
        return null;
    }

    [GeneratedRegex(@"(?<unit>[%₺$€]\s?)?(?<n>\d+(?:[.,]\d+)*)(?<after>\s?[%₺$€]|\s?(?:TL|lira|dolar|dollars?)\b)?", RegexOptions.IgnoreCase)]
    private static partial Regex Numbers();

    [GeneratedRegex(@"\bBIST\s?(?:30|100)\b")]
    private static partial Regex IndexName();

    // Yönlendirme ve tahmin (Türkçe, İngilizce). Tanımlardaki "satarsan", "yükselirken" gibi sözler takılmaz.
    [GeneratedRegex(@"\b(?:almalı|satmalı|tutmalı|beklemeli)\w*|\bal(?:manı|manızı|mayı)\s+öner|\böneri(?:rim|yorum|riz)\b|tavsiye\s+ed(?:er|iyor)|\bfırsat|mantıklı\s+ol|iyi\s+bir\s+zaman|"
        + @"\b(?:yüksel|düş|art|azal|kazan|kazandır|değerlen|toparlan)[ea]c[ea][kğ]|"
        + @"\bshould\s+(?:buy|sell|hold|wait)|\bI(?:'d| would)?\s+(?:recommend|suggest)|good\s+(?:time|opportunity)|\bwill\s+(?:rise|fall|go\s+up|go\s+down|increase|decrease|recover)\b",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Directive();

    [GeneratedRegex(@"\b(?:Claude|Anthropic|Opus|Haiku|Sonnet)\b", RegexOptions.IgnoreCase)]
    private static partial Regex Provider();
}
