using System.Text.Json;
using System.Text.Json.Serialization;

namespace mock_provider.Bank;

// Ayarlar dosyada durur: yeniden başlatınca son seçilen davranış sürer.
public class SettingsStore
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        Converters = { new JsonStringEnumConverter() },
    };
    private readonly string _path;
    private readonly Lock _gate = new();

    public BankSettings Current { get; private set; }

    public SettingsStore(IConfiguration configuration, ILogger<SettingsStore> logger)
    {
        _path = Path.GetFullPath(configuration["SettingsPath"] ?? "data/settings.json");
        Current = new BankSettings();
        if (!File.Exists(_path)) return;
        try
        {
            var saved = JsonSerializer.Deserialize<BankSettings>(File.ReadAllText(_path), Json);
            if (saved?.Validate() is null && saved is not null) Current = saved;
        }
        catch (JsonException ex)
        {
            logger.LogWarning(ex, "Saved settings are unreadable; defaults are used");
        }
    }

    public void Save(BankSettings settings)
    {
        lock (_gate)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
            File.WriteAllText(_path, JsonSerializer.Serialize(settings, Json));
            Current = settings;
        }
    }
}
