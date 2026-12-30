# Cüzdan ve Portföy Modülü

Bu dosya sanal cüzdanın, para yüklemenin, döviz çevirmenin ve Portföy'deki emirlerin mimarisini anlatır.
Amaç: para akışını ve hata durumlarını tek yerden okumak. Bütün para sanaldır; gerçek kart ve gerçek banka yoktur.
Elle tutulan kayıtlar (Varlık takibi) bu modülde değildir; `portfolio-service`'tedir ve cüzdana dokunmaz.

---

## Terimler

| Terim | Anlamı |
|-------|--------|
| Defter | Her para hareketinin satır satır yazıldığı tablo (`LedgerEntries`) |
| Çift taraflı kayıt | Her harekette bir hesaptan çıkan para başka hesaba girer; satırların toplamı sıfırdır |
| Idempotency | Aynı istek birden çok kez gelse de iş bir kez yapılır |
| Outbox | Gönderilecek event'in, iş verisiyle aynı DB işleminde kaydedildiği tablo |
| Inbox | İşlenmiş event numaralarının tutulduğu tablo; tekrar gelen event atlanır |
| Webhook | Sağlayıcının sonucu bizim adresimize bildirmesi |
| Provizyon | Alış emri için cüzdanda ayrılan para (`Hold`) |
| Saga | Birden çok servisteki işi event'lerle adım adım yürütmek; bir adım olmazsa öncekini geri almak |

## Servisler

```
web ── nginx ──┬─ /api/payments ─ payment-service ─ payment-gateway ─ mock-provider
               │                     ▲   │  ▲            ▲                 │
               │                     │   │  └── sonuç ───┘◄──── webhook ───┘
               │                 Redis Streams (event)
               │                     │   ▲
               └─ /api/trading ── trading-service ─── market-service (fiyat)
```

| Servis | Port | İşi | Verisi |
|--------|------|-----|--------|
| `payment-service` | 5003 | Cüzdan, defter, para yükleme, TL/USD çevirme, provizyon | Neon `payments` |
| `trading-service` | 5004 | Sanal emir ve pozisyon | Neon `trading` |
| `payment-gateway` | 5005 | İsteği sağlayıcının diline çevirir, webhook imzasını doğrular | Yok |
| `mock-provider` | 5010 | Sahte banka ve kontrol sayfası | Ayarlar dosyada, işlemler bellekte |

- Servis başka servisin tablosunu okumaz.
- `/internal` ve `/webhooks` yolları nginx'te yoktur; dışarıdan ulaşılamaz.
- Yeni sağlayıcı eklemek için `payment-gateway` içinde `IPaymentProvider` yaz. `payment-service` değişmez.

## İletişim biçimi

| İş | Yöntem | Neden |
|----|--------|-------|
| Bakiye, hareket, pozisyon okuma | API | Cevap hemen gerekir |
| Döviz çevirme | API, tek DB işlemi | Dış sistem yok |
| Para yükleme | API kaydeder, `PaymentWorker` yürütür | Banka geç cevap verir |
| Alış emrinin parası | Event | İki servisin verisi birlikte değişir |

## Para yükleme

1. Web `POST /api/payments/deposits` gönderir. `Idempotency-Key` başlığı zorunludur.
2. `payment-service` ödemeyi `Pending` yazar ve cevap döner.
3. `PaymentWorker` ödemeyi gateway üzerinden sağlayıcıya yollar. Kabul edilirse durum `Processing` olur.
4. Sağlayıcı webhook yollar. Gateway imzayı doğrular ve `payment-service`'e haber verir. `payment-service` bildirimin içeriğine güvenmez: sonucu gateway üzerinden sağlayıcıya kendisi sorar.
5. Sonuç onaysa durum `Succeeded` olur ve aynı DB işleminde deftere yazılır.
6. Webhook gelmezse `PaymentWorker` durumu kendisi sorar. Aralık 5 saniyeden başlar, en çok 2 dakikaya çıkar.

| Durum | Anlamı | Sonraki |
|-------|--------|---------|
| `Pending` | Sağlayıcı isteği henüz kabul etmedi | `Processing`, `Succeeded`, `Failed` |
| `Processing` | Sağlayıcı aldı, sonuç bekleniyor | `Succeeded`, `Failed`, `Review` |
| `Review` | Sağlayıcı işlemi tanımıyor; para hareketi belirsiz | `Succeeded`, `Failed` |
| `Succeeded` | Para cüzdanda | Son durum |
| `Failed` | Reddedildi | Son durum |

Zaman aşımı başarısızlık sayılmaz. Neden: sağlayıcı isteği almış olabilir. Aynı ödeme numarasıyla yeniden sorulur; sağlayıcı aynı numarayı ikinci kez işlemez.

## Defter

| Hareket | Çıkan hesap | Giren hesap |
|---------|-------------|-------------|
| Para yükleme | Sağlayıcı (`ProviderClearing`) | Kullanıcı (`Available`) |
| Döviz çevirme | Kullanıcı (verilen birim), havuz (alınan birim) | Havuz (`FxPool`), kullanıcı |
| Provizyon | `Available` | `Held` |
| Alış gerçekleşti | `Held` | Borsa (`Market`) ve artan para için `Available` |
| Provizyon iptali | `Held` | `Available` |
| Satış | Borsa (`Market`) | `Available` |

- Satırların toplamı her para biriminde sıfırdır. Değilse kayıt yapılmaz.
- Kullanıcı bakiyesi eksiye düşemez. Kural hem güncelleme koşulunda hem veritabanı kısıtındadır.
- `LedgerAuditJob` saatte bir bakiyeleri defterle karşılaştırır; fark varsa `Error` loglar.

## Döviz çevirme

- `POST /api/payments/fx/quotes` 30 saniye geçerli bir teklif döner. `POST /api/payments/fx/quotes/{id}/accept` teklifi uygular.
- Kur `market-service`'ten gelir (Frankfurter, günlük). Alış ve satışa `Fx:SpreadPercent` (varsayılan %0,5) makas eklenir.
- Alınan tutar 2 haneye aşağı yuvarlanır.

## Portföy emri

Yalnız BIST hissesi ve piyasa emri vardır.

**Alış (saga):**

1. `trading-service` emri `AwaitingFunds` yazar, `FundsRequested` yollar. İstenen tutar: son fiyat × adet × 1,10 + komisyon.
2. `payment-service` parayı ayırır ve `FundsReserved` yollar. Para yetmezse `FundsRejected` yollar; emir `Rejected` olur.
3. Emir `Open` olur ve fiyat bekler.
4. Fiyat gelince emir `Filled` olur, `BuySettled` gider. Artan para cüzdana döner.
5. Tutar ayrılan parayı aşarsa emir `Cancelled` olur, `FundsReleased` gider.

**Satış:** adet emir anında kilitlenir. Emir gerçekleşince `SaleSettled` gider ve para cüzdana girer.

**Fiyat kuralı:** Emir, verildiği andan sonraki fiyatla gerçekleşir. Kaynak fiyat gecikmeli olduğu için emir `Trading:PriceDelayMinutes` (varsayılan 15) dakika bekler. Neden: beklemezse gerçek fiyatı bilen kişi hep kazanır. Seans kapalıyken verilen emir sonraki seansı bekler; ekrandaki "en erken" zamanı açılış saatine göre hesaplanır.

## Event'ler

Redis Streams kullanılır. Her stream'i okuyan servisin bir consumer group'u vardır. Teslim "en az bir kez"dir; tekrarı Inbox eler.

| Stream | Event | Alanlar |
|--------|-------|---------|
| `trading-events` | `FundsRequested` | `orderId`, `userId`, `currency`, `amount` |
| | `BuySettled` | `orderId`, `cost` |
| | `FundsReleased` | `orderId` |
| | `SaleSettled` | `orderId`, `userId`, `currency`, `proceeds` |
| `payment-events` | `FundsReserved` | `orderId` |
| | `FundsRejected` | `orderId`, `reason` |

## Sahte banka (`mock-provider`)

Kontrol sayfası: `http://localhost:5010`. Ayar kaydedilince hemen geçerlidir.

| Ayar | Etkisi |
|------|--------|
| Gecikme (en az, en çok) | Sonuç bu aralıkta rastgele bir süre sonra çıkar |
| Kesim saati | Saatten sonra ve hafta sonu gelen işlem sonraki iş günü 09:00'a kalır |
| Onay ve cevapsız yüzdesi | Kalanı reddedilir |
| Ret nedeni | Yetersiz bakiye, limit aşımı, şüpheli işlem ya da rastgele |
| Teknik sorun | 500, bakım (503), kabul edip cevap vermeme; yüzdesi ayarlanır |
| Webhook | Normal, geç, iki kez, hiç, bozuk imzalı |

- Hazır senaryolar tek tıkla bütün ayarları değiştirir.
- Sayfada bekleyen işlem elle onaylanır, reddedilir ya da webhook'u yeniden yollanır.
- Servis yeniden başlayınca işlemler silinir, ayarlar kalır. "Banka kaydı kayboldu" durumu böyle denenir.

## Kurulum

1. Neon'da `payments` ve `trading` veritabanlarını aç.
2. `.env` dosyasına `PAYMENT_DB_CONNECTION_STRING` ve `TRADING_DB_CONNECTION_STRING` ekle. Aynısını deploy'un okuduğu `~/secrets/.env` dosyasına da ekle.
3. Tablolar servis açılırken kurulur.

## Sınırlar

- Modül yalnız dev ortamındadır (`docker-compose.override.yml`). Portföy ve Genel bakış bu servisler olmadan çalışmaz. Prod'a çıkmadan önce imaj hattı ve `nginx.prod.conf` güncellenmelidir.
- Resmi tatil takvimi yoktur. Tatilde emir son kapanışla gerçekleşebilir.
- Hisse bölünmesi sanal pozisyona uygulanmaz.
- Modülün kendi `/internal` uçlarında servisler arası kimlik doğrulama yoktur (bkz. `BACKLOG.md`, güvenilir ağ modeli). market-service çağrıları `X-Internal-Key` başlığıyla gider (`INTERNAL_API_KEY`); anahtar eksikse kur ve BIST fiyatı çağrıları 401 alır.
