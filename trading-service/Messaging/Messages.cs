using System.Text.Json;

namespace trading_service.Messaging;

// Gönderilecek event. İş verisiyle aynı DB işleminde yazılır; servis çökse de kaybolmaz.
public class OutboxMessage
{
    public long Sequence { get; set; }
    public Guid MessageId { get; set; } = Guid.NewGuid();
    public required string Type { get; set; }
    public required string Payload { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? SentAt { get; set; }

    public static OutboxMessage From<T>(T message) where T : notnull =>
        new() { Type = message.GetType().Name, Payload = JsonSerializer.Serialize(message, EventJson.Options) };
}

// İşlenmiş event. Aynı MessageId ikinci kez gelirse atlanır.
public class InboxMessage
{
    public Guid MessageId { get; set; }
    public DateTime ReceivedAt { get; set; } = DateTime.UtcNow;
}

public static class EventJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
}
