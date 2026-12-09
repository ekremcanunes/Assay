# Enstrüman Senkronu Sadeleştirme

Kapsam: `market-service` enstrüman senkronundan ETF'leri ve hisse–ETF çakışma mantığını kaldırmak.
Amaç: Twelve Data'dan yalnız kullanılan veriyi almak; ölü kodu ve gereksiz satırları silmek.

## Neden

- ETF'ler uygulamada kullanılmıyor. Portföy ve izleme listelerinde ETF yok (2026-12-09 sorgusu).
- ETF listeleri günde 2 Twelve Data isteği ve Neon'da yaklaşık 9.000 satır demek.
- Hisse–ETF çakışma mantığı (`IsConflict`) yalnız ETF'ler yüzünden var.

## Değişiklik

| Konu | Önce | Sonra |
|------|------|-------|
| Twelve Data istekleri | 5: BIST, NASDAQ, NYSE hisse + NASDAQ, NYSE ETF | 3: BIST, NASDAQ, NYSE hisse (`/stocks`) |
| Satırın kaynağı | `(Exchange, Type)` | `Exchange` |
| `Instrument.Type` | `stock` veya `etf` | Kaldırıldı |
| `Instrument.IsConflict` | Hisse–ETF çakışması işareti | Kaldırıldı |
| Hisse–ETF çakışma kuralı | Sembol sunulmaz, Warning loglanır | Kaldırıldı |
| Arama sıralaması | Hisse ETF'ten önce | Kural kaldırıldı (tüm satırlar hisse) |
| `ITwelveDataClient` | `GetListingsAsync(kind, exchange)` | `GetStocksAsync(exchange)` |

## Kalanlar

- Tablo anahtarı `(Market, Symbol)`. Aynı ABD sembolü NASDAQ ve NYSE listesinden gelirse tek satır olur; `Exchange` sabit kaynak sırasındaki ilk borsadır.
- Tür filtresi: `Common Stock`, `REIT`, `American Depositary Receipt`, `Depositary Receipt`. Twelve Data türü `Category` kolonunda kalır.
- %80 kuralı: kaynaktan gelen satır sayısı o kaynağın aktif satırlarının %80'inden azsa kaynak o gün atlanır.
- Başarısız ya da atlanan kaynağın satırlarına dokunulmaz.
- Listeden düşen satır silinmez, `IsActive = false` olur.
- `InstrumentSyncState` ve açılıştaki "kaçırılan çalışma" kontrolü.

## Migration

Tek migration, sıra önemli:

1. `DELETE FROM "Instruments" WHERE "Type" = 'etf'` — `Type` kolonu düşmeden önce.
2. `IsConflict` kolonunu düşür.
3. `Type` kolonunu düşür.

Çakışma yüzünden pasif kalan hisse satırları (ör. `GRIN`) sonraki senkronda kural engeli olmadığı için aktif olur.
market-service açılışta `Database.Migrate()` çalıştırır; temizlik lokal ve prod'da ilk açılışta uygulanır.

`Down` yönü kolonları geri ekler; silinen ETF satırları geri gelmez (sonraki senkron ETF çekmez).

## Test

| Adım | Beklenen |
|------|----------|
| `docker compose up -d --build market-service` | Servis açılır, migration hatasız uygulanır |
| Senkron logu | `sources: BIST: ok(...); NASDAQ: ok(...); NYSE: ok(...)` |
| `SELECT count(*) FROM "Instruments"` | Yaklaşık 8.000 (önce yaklaşık 17.000) |
| Arama: `AAPL`, `THYAO` | Sonuç döner |
| Arama: `QQQ` | Sonuç yok |
