using System.Text.Json;

namespace portfolio_service.Ask;

public record ConceptText(string Name, string Plain, string Technical);
public record Concept(string Id, string Type, List<string> Screens, string? Code, ConceptText Tr, ConceptText En)
{
    public ConceptText In(string lang) => lang == "en" ? En : Tr;
}

// concepts.json'ın bellekteki hâli (singleton). Dosya bozuksa ya da kimlik tekrar ediyorsa servis açılışta durur.
public class ConceptCatalog
{
    public const string AssistantId = "assistant";

    public IReadOnlyList<Concept> All { get; }
    private readonly Dictionary<string, Concept> _byId;

    public ConceptCatalog(string path)
    {
        All = JsonSerializer.Deserialize<List<Concept>>(File.ReadAllText(path), JsonSerializerOptions.Web)
            ?? throw new InvalidOperationException("Concept catalog is empty");
        _byId = All.ToDictionary(c => c.Id);
        if (!_byId.ContainsKey(AssistantId)) throw new InvalidOperationException("Concept catalog has no assistant entry");
    }

    public Concept? Find(string id) => _byId.GetValueOrDefault(id);
}
