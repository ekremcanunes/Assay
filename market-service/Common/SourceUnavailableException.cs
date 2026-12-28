namespace market_service.Common;

// Dış kaynağa şu an ulaşılamıyor (zaman aşımı, 429, 5xx). "Veri yok" demek değildir: sonuç önbelleğe yazılmaz,
// sonraki istek yeniden dener. CacheStore bunu yakalar ve çağırana null döner.
public class SourceUnavailableException(string message, Exception? inner = null) : Exception(message, inner);
