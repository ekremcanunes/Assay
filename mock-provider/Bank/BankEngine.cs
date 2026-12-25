namespace mock_provider.Bank;

// Sahte bankanın kendisi: işlemi alır, sonucu ayarlara göre belirler, zamanı gelince açıklar.
// İşlemler bilerek bellektedir: yeniden başlatmak "banka kaydı kayboldu" senaryosudur.
public class BankEngine(SettingsStore settings)
{
    private const string Approved = "00";
    private static readonly string[] DeclineCodes = ["51", "61", "59"];
    private static readonly TimeSpan IstanbulOffset = TimeSpan.FromHours(3);
    private const int MaxCharges = 1000;

    private readonly Lock _gate = new();
    private readonly Dictionary<string, Charge> _charges = [];

    // Aynı MerchantReference ikinci kez gelirse yeni işlem açılmaz, ilk kayıt döner.
    public ChargeView Receive(ChargeRequest request)
    {
        lock (_gate)
        {
            if (_charges.TryGetValue(request.MerchantReference, out var existing)) return existing.ToView();
            if (_charges.Count >= MaxCharges)
                _charges.Remove(_charges.Values.MinBy(c => c.ReceivedAt)!.Request.MerchantReference);

            var s = settings.Current;
            var code = PlanCode(request.CardToken, s);
            var charge = new Charge
            {
                ChargeId = $"ch_{Guid.NewGuid():N}"[..19],
                Request = request,
                PlannedCode = code ?? Approved,
                DueAt = code is null ? null : DueAt(DateTime.UtcNow, s),
            };
            _charges[request.MerchantReference] = charge;
            return charge.ToView();
        }
    }

    public ChargeView? Find(string reference)
    {
        lock (_gate) return _charges.GetValueOrDefault(reference)?.ToView();
    }

    public List<ChargeView> Recent(int count)
    {
        lock (_gate) return _charges.Values.OrderByDescending(c => c.ReceivedAt).Take(count).Select(c => c.ToView()).ToList();
    }

    // Zamanı gelen işlemleri sonuçlandırır ve döner.
    public List<ChargeView> CompleteDue(DateTime now)
    {
        lock (_gate)
        {
            var due = _charges.Values.Where(c => c.Status == ChargeStatus.Received && c.DueAt <= now).ToList();
            foreach (var charge in due) Complete(charge, charge.PlannedCode);
            return due.Select(c => c.ToView()).ToList();
        }
    }

    // Kontrol sayfasındaki elle onay/ret. Sonuçlanmış işlem değişmez.
    public ChargeView? Force(string reference, bool approve)
    {
        lock (_gate)
        {
            if (_charges.GetValueOrDefault(reference) is not { Status: ChargeStatus.Received } charge) return null;
            Complete(charge, approve ? Approved : DeclineCode(settings.Current.DeclineReason));
            return charge.ToView();
        }
    }

    private static void Complete(Charge charge, string code)
    {
        charge.Code = code;
        charge.Status = code == Approved ? ChargeStatus.Approved : ChargeStatus.Declined;
        charge.CompletedAt = DateTime.UtcNow;
    }

    // Kart sonucu zorlayabilir; "auto" kartında yüzdeler karar verir. Null: cevapsız.
    private static string? PlanCode(string card, BankSettings s)
    {
        switch (card)
        {
            case "approved": return Approved;
            case "insufficient_funds": return "51";
            case "limit_exceeded": return "61";
            case "silent": return null;
        }
        var roll = Random.Shared.Next(100);
        if (roll < s.ApprovePercent) return Approved;
        return roll < s.ApprovePercent + s.SilentPercent ? null : DeclineCode(s.DeclineReason);
    }

    private static string DeclineCode(DeclineReason reason) => reason switch
    {
        DeclineReason.InsufficientFunds => "51",
        DeclineReason.LimitExceeded => "61",
        DeclineReason.SuspectedFraud => "59",
        _ => DeclineCodes[Random.Shared.Next(DeclineCodes.Length)],
    };

    // Kesim saatinden sonra ya da hafta sonu gelen işlem sonraki iş günü 09:00'da işlenmeye başlar.
    public static DateTime DueAt(DateTime utcNow, BankSettings s)
    {
        var delay = TimeSpan.FromSeconds(Random.Shared.Next(s.DelayMinSeconds, s.DelayMaxSeconds + 1));
        var local = utcNow + IstanbulOffset;
        var cutoff = TimeOnly.ParseExact(s.CutoffTime, "HH:mm").ToTimeSpan();
        if (!s.CutoffEnabled || (!IsWeekend(local) && local.TimeOfDay < cutoff)) return utcNow + delay;

        var day = local.Date.AddDays(1);
        while (IsWeekend(day)) day = day.AddDays(1);
        return DateTime.SpecifyKind(day.AddHours(9) - IstanbulOffset, DateTimeKind.Utc) + delay;
    }

    private static bool IsWeekend(DateTime d) => d.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
}
