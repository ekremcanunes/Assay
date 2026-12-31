# Loglama Standardı

Bu doküman bağlayıcıdır. Log yazan veya log altyapısına dokunan her değişiklik buna uyar.

## 1. Temel Kural

> **Servis stdout'a yazar. Logun nereye gideceğine platform karar verir.**

Uygulama kodu dosya yolu, rotasyon, CloudWatch veya herhangi bir log hedefi bilmez. Yalnızca `ILogger` ile olay üretir; Serilog bunu stdout'a basar; oradan sorumluluk Docker'a ve (prod'da) AWS'ye geçer.

Bu kural taşınabilirliği sağlar: EC2 → ECS → EKS geçişlerinde **uygulama kodunda tek satır değişmez**, yalnızca altyapı konfigürasyonu değişir. ([12-Factor App XI: Logs as event streams](https://12factor.net/logs))

**Yasak:** Uygulamadan dosyaya log yazmak (`WriteTo.File`), log dosyası yolu konfigüre etmek, log rotasyonunu uygulama içinde çözmeye çalışmak.

## 2. Format

- **Container'da (Development dışı):** Ortak şemayla tek satır JSON (aşağıda). Makine tarafından ayrıştırılabilir; CloudWatch'ta alan bazlı sorgulanır (`{ $.Symbol = "AAPL" }`).
- **Lokal `dotnet run` (Development):** Okunabilir düz metin. Geliştirici deneyimi için bilinçli istisna; container'a çıkan hiçbir ortamı etkilemez.

Seçim `Program.cs` içinde `builder.Environment.IsDevelopment()` ile yapılır.

JSON logu terminalde okumak için: `docker compose logs market-service | jq`

### Ortak şema

Kendi yazdığımız her servis (iki .NET servisi ve nginx) aynı çekirdek alanları yazar. Neden: logu toplayan araç değişince servis değişmez; tek sorgu bütün servislerde çalışır.

| Alan | Anlamı | Not |
|------|--------|-----|
| `timestamp` | Olayın zamanı | ISO 8601 |
| `level` | Seviye | `Information`, `Warning`, `Error`. Her satırda yazılır. |
| `message` | Okunur mesaj | Şablonun değerlerle doldurulmuş hâli |
| `trace_id` | İstek numarası | Bkz. §5. Arka plan işinin satırında yoktur. |
| `exception` | Hata ayrıntısı | Yalnız loga hata nesnesi verildiyse |
| `version` | Deploy edilen commit'in ilk 7 hanesi | Yalnız .NET servisleri. Compose `APP_VERSION` ile verir. |

Mesajın kendi alanları çekirdek alanlardan sonra gelir:

```json
{"timestamp":"2026-12-23T10:15:02.1234567Z","level":"Warning","message":"Fiyatlar alınamadı; 5 sembol fiyatsız gösteriliyor","trace_id":"b124f3152faa9f7871fdbc03d740d61b","Count":5,"UserId":"a83e…","version":"045384f"}
```

- Mesajın alanını büyük harfle başlat: `{Count}`, `{Symbol}`. Neden: çekirdek alanla aynı adı taşıyan alan (`{message}`, `{level}`) onu ezer.
- Şema iki yerde tanımlıdır: .NET'te `Program.cs` içindeki `LogTemplate`, nginx'te [`nginx.log.conf`](../../web/nginx.log.conf). Çekirdek alan eklersen ikisini birlikte değiştir.
- Servis adını ve ortamı satıra yazma. Toplayıcı ekler.
- Kratos hazır üründür ve kendi alan adlarını yazar. Toplayıcı seviyesini ortak adlara çevirir.

## 3. Seviye Politikası

| Ortam | Seviye | Gerekçe |
|-------|--------|---------|
| Lokal geliştirme | `Information` | Teşhis kolaylığı, maliyet yok |
| Test / lokal compose | `Information` | Hata ayıklama ihtiyacı yüksek, hacim sınırlı |
| **Prod (AWS)** | **`Warning`** | Maliyetin ana kalemi ingest edilen satır sayısıdır |

Prod'da `Information` **kalıcı olarak açık bırakılmaz**. Sorun analizi için geçici açılır, iş bitince geri alınır.

**İstisna — istek logu.** Prod `Warning` iken `UseSerilogRequestLogging()`'in ürettiği satır (`Information`) de düşerdi; o zaman elde yalnızca 5xx veren istekler kalır, "çalışıyor ama yavaş" durumu görünmez. Bu yüzden `appsettings.json`'da yalnızca o kaynak geri açılmıştır:

```json
"Serilog.AspNetCore.RequestLoggingMiddleware": "Information"
```

Kapsamı istek başına tek satırdır (§4); uygulamanın geri kalan `Information` logları prod'da kapalı kalır. **Bu override silinmez** — silinirse prod'da trafik ve süre görünürlüğü tamamen kaybolur.

**İstisna — BIST endeks senkronu (market-service).** `market_service.Services.IndexConstituentSyncJob` ve `market_service.Services.IndexConstituentSyncer` da `Information`'a açılmıştır. Job her çalışmada ne yaptığını tek `Information` satırıyla yazar (kapalı / liste taze / kaynak yeni değil / liste güncellendi); prod `Warning` iken bu satırlar düşerdi ve job'ın çalışıp çalışmadığı görünmezdi. Hacim çalışma başına bir satırdır.

**İstisna — enstrüman senkronu (market-service).** `market_service.Services.InstrumentSyncJob` ve `market_service.Services.InstrumentSyncer` aynı sebeple `Information`'a açılmıştır. Çalışma başına bir özet satırı yazar.

**İstisna — fiyat alarmı (portfolio-service).** `portfolio_service.Services.PriceAlertChecker` aynı sebeple `Information`'a açılmıştır. Bekleyen alarm varsa çalışma başına bir özet satırı yazar (5 dakikada bir).

### Seviye nasıl değiştirilir

Deploy gerektirmez — `.env` dosyasındaki üç ayrı kadran ile. Her biri farklı bir log kümesini yönetir; **tek bir kadran hepsini birden açmaz**:

| Değişken | Kapsam | Varsayılan | Ne zaman açılır |
|----------|--------|------------|-----------------|
| `LOG_LEVEL` | Uygulamanın kendi logları (`Default`) | `Information` | Prod'da `Warning`; kendi kodunun akışını izlerken `Debug` |
| `LOG_LEVEL_FRAMEWORK` | `Microsoft`, `System` | `Warning` | ASP.NET pipeline / HttpClient teşhisi |
| `LOG_LEVEL_EFCORE` | `Microsoft.EntityFrameworkCore` (portfolio-service, market-service) | `Warning` | Üretilen SQL'i görmek gerektiğinde |

Karşılığı ortam değişkenleri (`docker-compose.yml`'de bağlıdır, AWS'de aynı isimlerle set edilir):

```bash
Serilog__MinimumLevel__Default=Warning
Serilog__MinimumLevel__Override__Microsoft=Warning
Serilog__MinimumLevel__Override__Microsoft.EntityFrameworkCore=Warning
```

**Neden ayrı kadranlar:** `Default` yalnızca kendi loglarını etkiler, `Override` altındakileri **hareket ettirmez**. `LOG_LEVEL=Debug` yazıp EF Core'un SQL'ini beklemek boşunadır; o `LOG_LEVEL_EFCORE` ile açılır. EF'in ayrı tutulmasının sebebi hacimdir — HTTP teşhisi için framework'ü açarken her SQL sorgusunu da loglamak zorunda kalmazsın.

**Üç uyarı:**

1. **Geçersiz değer servisi çökertir.** Serilog seviye adını büyük/küçük harf duyarsız çözer (`warning` çalışır) ama tanımadığı bir kelimede (`info`, `verbose` değil de yazım hatası) `InvalidOperationException` fırlatır ve uygulama hiç ayağa kalkmaz. Geçerli değerler: `Verbose`, `Debug`, `Information`, `Warning`, `Error`, `Fatal`.
2. **`LOG_LEVEL_FRAMEWORK=Information` query string'i loglamaya başlar.** ASP.NET'in kendi `Request starting ... {QueryString}` satırı geri gelir; §4'ün hassas veri yasağıyla çakışır. Teşhis bitince `Warning`'e geri alınır, prod'da açık bırakılmaz.
3. **Başlangıç satırları kadranlardan etkilenmez.** `Microsoft.Hosting.Lifetime` `appsettings.json`'da `Information`'a sabitlenmiştir (daha spesifik `Override` kazanır); `LOG_LEVEL_FRAMEWORK=Error` yapsan bile "Now listening on / Application started" satırları düşmeye devam eder. Bu kasıtlıdır — servisin ayağa kalktığını görmek her ortamda gerekir.

### Gürültü bastırma (`Override`)

`appsettings.json` içinde framework ad alanları `Warning`'e sabitlenmiştir:

- `Microsoft`, `System` — her iki serviste
- `Microsoft.EntityFrameworkCore` — portfolio-service ve market-service'te (her SQL sorgusunu `Information` seviyesinde loglar, hacmin başlıca kaynağıdır)

Yeni bir gürültülü kütüphane fark edilirse çözüm seviyeyi global düşürmek değil, o ad alanı için `Override` eklemektir.

## 4. Ne Loglanır, Ne Loglanmaz

**Loglanır:**
- Dış servis hataları (Yahoo/TwelveData/Frankfurter erişilemedi, rate limit)
- İş kuralı ihlalleri ve beklenmeyen durumlar (`Warning`+)
- İş olayı: emrin ve ödemenin durum değişimi, değişim başına bir `Information` satırı (`OrderStatus`, `PaymentStatus`, `Reason`). Hisse, adet ve tutar yazma. Grafana'daki emir ve ödeme panelleri bu satırları sayar.
- HTTP istekleri — `UseSerilogRequestLogging()` ile **istek başına tek satır** (method, path, status, süre). Framework'ün varsayılan 3-4 satırlık dağınık request logu yerine geçer; hem okunabilir hem daha az hacim.

**Loglanmaz (asla):**
- Şifre, token, session cookie, API anahtarı
- Kullanıcının tam portföy içeriği veya finansal pozisyonu
- Kişisel veri (e-posta dahil) — kullanıcı ayrımı gerekiyorsa Kratos identity ID kullanılır

**nginx erişim logu** ([`nginx.log.conf`](../../web/nginx.log.conf)) istek başına tek satır JSON yazar:

- Yolu `?` sonrası olmadan yazar. Sorgu kısmında Kratos akış kimliği ve arama metni bulunur.
- İstemci IP'sini yazar. Bu, kişisel veri yasağının tek istisnasıdır. Neden: rate limit ve saldırı teşhisi IP olmadan yapılamaz.
- `error_log` biçimi nginx'te değiştirilemez. Hata satırı düz metindir ve isteği sorgu kısmıyla birlikte yazar.

**Claude kayıtları loga değil tabloya yazılır.** "Ekrana sor"un Claude'a giden ham isteği ve dönen ham cevabı Neon'daki `ClaudeCalls` tablosundadır ([`AskRecorder`](../../portfolio-service/Ask/AskRecorder.cs)). Neden tablo: içerik kişisel veridir, az satırdır ve günler sonra SQL ile incelenir.

- Her gidiş geliş bir satırdır; yeniden deneme de ayrı satırdır. Bir sorunun satırları aynı `AskId`'yi taşır, `Sequence` sırayı verir.
- `Outcome` sonucu söyler: `selected`, `out_of_scope`, `assistant`, `shown`, `rejected:<neden>`, `failed`.
- `TraceId`, Grafana'daki `trace_id` ile aynıdır.
- İstek başlıklarını yazma. Neden: API anahtarı oradadır.
- Kayıt 30 gün sonra silinir (`Ask:RetentionDays`, [`AskRetentionJob`](../../portfolio-service/Ask/AskRetentionJob.cs)).
- Örnek sorgu `COMMANDS.md`'dedir.

**Tarayıcı hataları.** Yakalanmayan JavaScript hatasını [`errorReporter.js`](../../web/src/lib/errorReporter.js) `POST /api/client-errors` ile bildirir. portfolio-service `Warning` olarak loglar: `BrowserError`, `BrowserStack`, `PagePath`. Uç oturum istemez; IP başına dakikada 20 istekle sınırlıdır.

**`catch` hatayı yutmaz.** Kullanıcıya hata ya da eksik veri dönen her `catch`, sebebi istisna nesnesiyle loglar.

**Döngü içinde loglama yapılmaz.** N sembol için N log satırı yerine tek özet satır yazılır (`"{Count} sembol için fiyat alınamadı"`).

## 5. Yapılandırılmış Log Yazımı

Mesajı string birleştirme ile kurma — **şablon + parametre** kullan. Parametreler JSON'da ayrı alan olur ve sorgulanabilir:

```csharp
// DOĞRU — Symbol ve StatusCode CloudWatch'ta filtrelenebilir alan olur
_logger.LogWarning("Fiyat alınamadı {Symbol}, kaynak yanıtı {StatusCode}", symbol, response.StatusCode);

// YANLIŞ — tek düz metin, filtrelenemez
_logger.LogWarning($"Fiyat alınamadı {symbol}, kaynak yanıtı {response.StatusCode}");
```

Bir istek boyunca tüm loglara ortak alan eklemek için `LogContext` kullanılır:

```csharp
using (LogContext.PushProperty("UserId", userId))
{
    // bu scope'taki her log satırında UserId alanı bulunur
}
```

`UserId` alanını portfolio-service, payment-service ve trading-service'te `KratosMiddleware` ekler. Değeri Kratos identity ID'dir. Başka yerde tekrar ekleme. market-service `UserId` yazmaz; satırları trace ID ile eşleşir.

### Sürenin dağılımı

İstek satırı (`HTTP GET ... responded`) sürenin nereye gittiğini de taşır. Değerleri `RequestStats` toplar, `ExternalCallTimer` ölçer.

| Alan | Servis | Anlamı |
|------|--------|--------|
| `KratosMs`, `KratosCalls` | portfolio, market, payment, trading | Oturum kontrolü |
| `MarketMs`, `MarketCalls` | portfolio, payment, trading | market-service çağrıları |
| `GatewayMs`, `GatewayCalls` | payment-service | payment-gateway çağrıları |
| `ClaudeMs`, `ClaudeCalls` | portfolio-service | "Ekrana sor"un Claude API çağrıları. Soru ve cevap metni loglanmaz; `ClaudeCalls` tablosundadır (§4) |
| `VirtualMoneyMs`, `VirtualMoneyCalls` | portfolio-service | "Ekrana sor"un trading-service ve payment-service çağrıları |
| `YahooMs`, `YahooCalls` | market-service | Yahoo çağrıları |
| `FrankfurterMs`, `FrankfurterCalls` | market-service | Kur çağrıları |
| `CacheHits`, `CacheMisses` | market-service | Redis'ten gelen ve kaynaktan çekilen kayıt sayısı |

- `...Ms` değeri, en az bir cevabın beklendiği süredir. Aynı anda giden çağrılar üst üste sayılmaz.
- `Elapsed` ile bu değerlerin farkı servisin kendi işi ve veritabanıdır.
- Dış çağrı başına ayrı satır yazma (§4).
- Bir istek içinde yeni bir dış kaynağa gidiyorsan `HttpClient` kaydına `.AddHttpMessageHandler(Timed("Ad"))` ekle.

### Trace ID

Trace ID, bir isteğin geçtiği bütün servislerde aynı kalan numaradır. nginx üretir ve `traceparent` başlığıyla iletir. .NET servisleri başlığı kendisi okur ve sonraki servise taşır; kod gerekmez.

Alan adı her serviste `trace_id`'dir. Arka plan işinin satırında bulunmaz, çünkü o satır bir istekten doğmaz.

nginx'e yeni bir `proxy_pass` bloğu eklersen `proxy_set_header traceparent $trace_parent;` satırını da ekle. Neden: `proxy_set_header` satırları blok başınadır, unutulan blokta iz kopar.

## 6. Docker Log Rotasyonu

`docker-compose.yml` içinde `x-logging` anchor'ı ile **tüm servislere** uygulanır:

```yaml
x-logging: &default-logging
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

**Rotasyon nedir:** Log dosyası 10 MB'a ulaşınca kapatılır, yenisi açılır; en fazla 3 dosya tutulur, dördüncü gerektiğinde en eski silinir. Container başına üst sınır **30 MB**. Rotasyon tanımlanmazsa dosya container yaşadıkça sınırsız büyür ve diski doldurur.

Yeni bir servis eklendiğinde `logging: *default-logging` satırı eklenmesi zorunludur.

## 7. AWS'ye Geçiş

İlk hedef: **EC2 + docker compose**. Bu yapıda uygulama tarafında değişiklik gerekmez, yalnızca aşağıdakiler kurulur:

1. **Log driver'ı `awslogs`'a çevir** (veya CloudWatch agent kur). `json-file` yerine loglar doğrudan CloudWatch Logs'a akar.
2. **Retention süresi ZORUNLU olarak set edilir.** CloudWatch log grubunun varsayılanı "süresiz saklama"dır ve **faturanın kontrolsüz şişmesinin bir numaralı sebebi budur**. Öneri: 30 gün (test), 90 gün (prod).
3. **Seviye `Warning`** — `Serilog__MinimumLevel__Default=Warning`.
4. **Bütçe alarmı** kurulur (CloudWatch Billing Alarm), log ingest beklenmedik artarsa haber verir.
5. Uzun süre saklanması gerekenler için S3'e export + Glacier yaşam döngüsü değerlendirilir (CloudWatch'ta saklamaktan belirgin ucuzdur).

ECS/Fargate'e geçilirse: task definition'da `awslogs` log driver'ı tanımlanır; yine uygulama kodu değişmez.

## 8. Kontrol Listesi (yeni servis eklerken)

- [ ] `Serilog.AspNetCore` ve `Serilog.Expressions` paketleri eklendi
- [ ] `Program.cs`'te `AddSerilog(...)` + `UseSerilogRequestLogging()` var
- [ ] `Program.cs` ortak şemayı (`LogTemplate`) ve `version` alanını kullanıyor (bkz. §2)
- [ ] `docker-compose.yml`'de servise `APP_VERSION` verildi
- [ ] `appsettings.json`'da `Serilog:MinimumLevel` bölümü var, eski `Logging:LogLevel` bölümü **yok**
- [ ] `docker-compose.yml`'de servise `logging: *default-logging` eklendi
- [ ] `docker-compose.yml`'de servise `Serilog__MinimumLevel__*` kadranları eklendi (bkz. §3)
- [ ] Servis dosyaya log yazmıyor, yalnızca stdout'a
- [ ] `observability/alloy/config.alloy` içindeki `selector` servisin adını kapsıyor (yoksa `level` alanı çıkmaz)
- [ ] Grafana'da servis adı eklendi: `genel-bakis.json` (ayakta servis sayısı ve eşiği, hata satırı, son hatalar, servis süresi), `servis.json` (`Servis` listesi)
- [ ] `kurallar.yml`'de `servis-hatasi` ve `servis-kapali` kuralları servisi kapsıyor
- [ ] `HttpClient` kayıtlarında `Timed(...)` var (bkz. §5)

## 9. Ek — `docker-compose.yml` sözdizimi

| Sözdizimi | Katman | Anlamı |
|-----------|--------|--------|
| `x-logging:` | Compose | "Bu anahtarı yok say" — tanımı barındıracak yer |
| `&ad` | YAML | Değeri etiketle (tanımla) |
| `*ad` | YAML | Etiketlenen değeri buraya genişlet (kullan) |

## 10. Toplama (dev)

Dev'de bütün container logları tek yerde toplanır. Servisler `docker-compose.override.yml`'dedir; prod'da çalışmaz.

```
container stdout → Docker → socket-proxy → Alloy → Loki → Grafana
```

| Parça | Görevi | Ayar |
|-------|--------|------|
| `socket-proxy` | Docker'a bağlanan tek parça. Yalnız okuma izni verir. | `docker-compose.override.yml` |
| `alloy` | Logları okur, JSON'u açar, etiketler, Loki'ye gönderir. | `observability/alloy/config.alloy` |
| `loki` | Logları saklar. Süre `LOKI_RETENTION` ile değişir, varsayılan `24h`. | `observability/loki/loki.yml` |
| `grafana` | Arama, panel ve alarm ekranı. Kaynakları, paneli ve kuralları dosyadan kendisi yükler. | `observability/grafana/provisioning/` |

Adresler: Grafana `http://localhost:3000`, Alloy `http://localhost:12345`. İkisi de yalnız bu makineden açılır.

**Etiketi az tut.** Loki'de her etiket değeri ayrı bir indeks parçası açar. `service_name` ve `deployment_environment` yeter. `level` ve `trace_id` satıra bağlı alandır, indekslenmez; `|` ile süz. `UserId` satırın JSON'undadır; önce `| json` ile aç.

Örnek sorgular (Grafana → Explore → Loki):

```logql
# Bir servisin hataları
{service_name="portfolio-service"} | level="Error"

# Bir isteğin bütün servislerdeki satırları
{service_name=~".+"} |= "<trace id>"

# nginx'te 1 saniyeden uzun süren istekler
{service_name="web"} | json | duration_s > 1
```

## 11. Metrik, panel ve alarm (dev)

```
sunucu ve container'lar → Telegraf → Prometheus → Grafana → e-posta (Mailpit)
```

| Parça | Görevi | Ayar |
|-------|--------|------|
| `telegraf` | 15 saniyede bir bellek, disk, CPU, container belleği ve yeniden başlama sayısını ölçer. | `observability/telegraf/telegraf.conf` |
| `prometheus` | Metrikleri 7 gün saklar. | `observability/prometheus/prometheus.yml` |
| Panel | Üç sayfa, aşağıda. Grafana girişte "Genel bakış"ı açar. | `observability/grafana/provisioning/dashboards/` |
| Alarm | On kural, dakikada bir değerlendirilir. | `observability/grafana/provisioning/alerting/` |

Sayfalar dört sinyale göre düzenlidir: trafik, hata, süre, doluluk (Google SRE "four golden signals").

| Sayfa | Cevapladığı soru | Dosya |
|-------|------------------|-------|
| 1 · Genel bakış | Sistem sağlıklı mı? | `genel-bakis.json` |
| 2 · Servis | Seçilen serviste sorun nerede? | `servis.json` |
| 3 · Altyapı | Sunucu ve container'lar dayanıyor mu? | `altyapi.json` |

Yeni panel eklerken:

- Başlığı kısa yaz, açıklama (`description`) alanını doldur, birimi (`unit`) seç.
- Eşik rengini alarm eşiğiyle aynı tut. Yeşil iyi, turuncu dikkat, kırmızı sorun.
- Paneli sorusuna uyan sayfaya koy. Sayfa ekleme, önce var olan üçüne bak.

Paneli ve kuralları dosyada değiştir. Ekranda yapılan değişiklik kalıcı değildir. Dosya değişince `docker compose restart grafana` çalıştır.

| Alarm | Koşul | Kaynak |
|-------|-------|--------|
| Servis hata yazdı | 5 dakikada 1 `Error` ya da `Fatal` satırı | Log |
| 5xx cevapları arttı | 5 dakikada 5 istek | Log |
| Senkron kaynağı okunamadı | 15 dakikada 1 senkron uyarısı | Log |
| Fiyat alarmı e-postası gitmedi | 15 dakikada 1 uyarı | Log |
| Ödeme hattında sorun | 15 dakikada 3 uyarı: banka cevap vermedi, webhook reddedildi ya da iletilemedi | Log |
| Tarayıcı hataları arttı | 15 dakikada 5 bildirim | Log |
| Servis ayakta değil | `web`, altı .NET servisi, `kratos` ya da `redis` 2 dakika yok | Metrik |
| Container kendiliğinden yeniden başladı | 10 dakikada 1 | Metrik |
| Sunucu belleği doluyor | 5 dakika boyunca %90 üstü | Metrik |
| Sunucu diski doluyor | 5 dakika boyunca %85 üstü | Metrik |

Dev'de alarm postası gerçek adrese gitmez; Mailpit'e düşer (`http://localhost:8025`).

Prod'da bu yığın çalışmaz. Aynı koşulları CloudWatch alarmı olarak Terraform ile kur (§7).

## 12. İstek izleri (dev)

İz (trace), bir isteğin adım adım süresini gösteren zaman çizgisidir. Her adıma span denir. Log "ne oldu" sorusunu, iz "süre nereye gitti" sorusunu cevaplar.

```
.NET servisleri ve Kratos → Alloy → Tempo → Grafana
```

| Kaynak | Ürettiği adımlar |
|--------|------------------|
| Altı .NET servisi | Gelen istek, dış HTTP çağrıları, veritabanı sorguları (`payment-gateway` ve `mock-provider`'ın veritabanı yoktur) |
| Kratos | Oturum kontrolü ve kendi veritabanı sorguları |
| nginx | Adım üretmez. Yalnız istek numarasını üretir (§5). |

- İzi OpenTelemetry ile üret ve OTLP ile gönder. Neden: hedef değişince servis kodu değişmez.
- Servise yalnız Alloy'un adresini ver (`OTEL_EXPORTER_OTLP_ENDPOINT`). Tempo'nun adresini servise yazma.
- Adres verilmeyen ortamda servis iz üretmez. Prod böyledir.
- Yeni .NET servisinde `Program.cs`'teki `AddOpenTelemetry()` bloğunu kullan.
- İze de hassas veri yazma (§4). Adresin `?` sonrasındaki değerler `Redacted` olarak yazılır; bu ayarı kapatma.
- Saklama süresi 24 saattir (`observability/tempo/tempo.yml`).

Zaman çizgisini açmak için: Servis sayfasında "Son istekler" listesinden Trace ID'ye tıkla ya da bir log satırında "Zaman çizgisi" bağlantısını kullan.
