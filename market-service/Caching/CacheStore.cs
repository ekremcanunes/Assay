using System.Collections.Concurrent;
using System.Text.Json;
using market_service.Common;
using Microsoft.Extensions.Caching.Distributed;

namespace market_service.Caching;

// "Cache'e bak, yoksa çek, yaz" akışının tek uygulaması. Kayıt bitiş anıyla birlikte saklanır,
// çünkü IDistributedCache bir kaydın kalan süresini veremez.
public class CacheStore(IDistributedCache cache, CacheLifetime lifetime, RequestStats stats)
{
    private record Entry<T>(T Value, DateTimeOffset ExpiresAt);

    // Şu an kaynaktan çekilen anahtarlar (süreç geneli). Aynı kaydı isteyen ikinci istek kaynağa gitmez,
    // birincinin sonucunu bekler. Sonuç metin olarak paylaşılır: her istek kendi nesnesini açar, biri değiştirse
    // öteki etkilenmez. null: kaynak veri vermedi.
    private static readonly ConcurrentDictionary<string, Lazy<Task<string?>>> InFlight = new();

    // fetch null dönerse cache'e yazılmaz (bir sonraki istek yeniden dener).
    // ttl değere göre seçilebilir (ör. başarılı kapanış Permanent, başarısız Failure).
    public async Task<T?> GetOrSetAsync<T>(string key, Func<Task<T?>> fetch, Func<T, TimeSpan> ttl) where T : class
    {
        if (Open<T>(await cache.GetStringAsync(key)) is { } hit)
        {
            stats.CacheHit();
            lifetime.Report(hit.ExpiresAt);
            return hit.Value;
        }

        stats.CacheMiss();
        var mine = new Lazy<Task<string?>>(() => FetchAndStoreAsync(key, fetch, ttl));
        var running = InFlight.GetOrAdd(key, mine);
        string? stored;
        try
        {
            stored = await running.Value;
        }
        finally
        {
            // Yalnız başlatan siler; hata da olsa kayıt kalmaz, sonraki istek yeniden dener.
            if (ReferenceEquals(running, mine)) InFlight.TryRemove(KeyValuePair.Create(key, mine));
        }

        if (Open<T>(stored) is not { } entry) return null;
        lifetime.Report(entry.ExpiresAt);
        return entry.Value;
    }

    private async Task<string?> FetchAndStoreAsync<T>(string key, Func<Task<T?>> fetch, Func<T, TimeSpan> ttl) where T : class
    {
        // İlk bakıştan sonra başka bir istek kaydı yazmış olabilir.
        var stored = await cache.GetStringAsync(key);
        if (Open<T>(stored) != null) return stored;

        var value = await fetch();
        if (value == null) return null;

        var expiresAt = DateTimeOffset.UtcNow + ttl(value);
        var json = JsonSerializer.Serialize(new Entry<T>(value, expiresAt));
        await cache.SetStringAsync(key, json, new DistributedCacheEntryOptions { AbsoluteExpiration = expiresAt });
        return json;
    }

    // Eski biçimdeki (zarfsız) kayıtta Value null gelir → yok sayılır, yeniden çekilip üzerine yazılır.
    private static Entry<T>? Open<T>(string? json) where T : class =>
        json != null && JsonSerializer.Deserialize<Entry<T>>(json) is { Value: not null } entry ? entry : null;
}
