# Backlog

Sonraya bırakılan işler. Her madde: sorun, neden önemli, seçenekler, öneri. İşe başlanınca maddeye tarih + dal yazılır, bitince silinir (karar kaydı gerekiyorsa ilgili modül dokümanına taşınır).

---

## Atlas değişikliği Assay pipeline'ını tetikliyor

*Eklendi: 2026-11-02 · Bağlam: Atlas (`feat/atlas`, spec `docs/superpowers/specs/2026-11-02-atlas-design.md` §7)*

**Sorun.** `build-push.yml` (`main-prod`) ve `wsl-deploy.yml` (`test`) `paths-ignore` taşımıyor. Yalnız `atlas/` değiştiren bir merge de Assay'ın üç image'ını yeniden build eder ve EC2'ye (veya WSL'e) deploy eder.

**Şu anki etkisi.** Gereksiz build süresi ve ECR'da gereksiz image; deploy sırasında kısa kesinti. Veri kaybı yok.

**Öneri.** İki workflow'a `paths-ignore: [ "atlas/**" ]` eklensin (`codeql.yml`'deki kalıp). Karışık commit'te pipeline yine çalışır. Prod pipeline işi: `PIPELINE-SECURITY.md` okunarak, öğrenme modunda.

---

## Prod deploy: durum şeridi için ortam değişkenleri

*Eklendi: 2026-10-31 · Bağlam: Piyasa ekranı / durum şeridi*

**Durum.** `/api/system/status` ortamı ve bölgeyi `DEPLOY_ENV` / `DEPLOY_REGION` env'lerinden okur (`docker-compose.yml`, portfolio-service). Local'de `local` ve boş gelir. Sürüm `APP_VERSION=${IMAGE_TAG}` — prod'da zaten commit SHA, ek iş yok.

**Yapılacak.** `deploy/scripts/deploy.sh` compose'u çalıştırmadan önce `DEPLOY_ENV=prod` ve `DEPLOY_REGION=$AWS_REGION` export etsin. Yapılmazsa Ayarlar'daki sistem kartı prod'da "local" der (yanlış ama zararsız). Pipeline işi olduğu için `PIPELINE-SECURITY.md` okunarak, öğrenme modunda adım adım.

**Not — seans tatilleri.** BIST açık/kapalı Yahoo'nun `currentTradingPeriod` alanından türetiliyor; hafta sonunu doğru yakaladığı görüldü (2026-10-31). Resmî tatil gününde nasıl davrandığı henüz doğrulanmadı — ilk tatilde kontrol edilmeli, yanlışsa tatil takvimi eklenir.

---

## Kayıtta hesap, e-posta kodu girilmeden oluşuyor

*Eklendi: 2026-10-04 · Bağlam: OTP/2FA işi (`feat/otp-2fa`)*

> **Geçersiz (2026-11-29):** Kendi kendine kayıt kapatıldı; hesaplar yalnız davetle, Kratos Admin API üzerinden açılıyor. Kayıt akışı artık çalışmadığı için bu madde uygulanmaz.

**Sorun.** "Hesap Oluştur"a basıldığı anda Kratos kimliği veritabanına yazar (`verified: false`), doğrulama kodunu sonra gönderir. Kullanıcı kodu girmeden sayfayı kapatırsa hesap yine de vardır. İstenen davranış: **kod girilmeden hesap olmamalı / kullanılamamalı.**

**Şu anki etkisi.** 2FA açıkken (`AUTH_REQUIRED_AAL` ≠ `aal1`) girişte e-postaya OTP gittiği için doğrulanmamış hesap panele pratikte giremez. Ama Kratos'ta adres `verified: false` kalır ve 2FA kapatılırsa doğrulanmamış hesap engelsiz girer.

**Seçenekler.**

| | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| **A** | Kratos `require_verified_address` login hook'u: doğrulanmamış hesap şifre adımında reddedilir | Birkaç satır config; garantiyi Kratos verir | Doğrulanmamış satırlar DB'de birikir (isteğe bağlı periyodik temizlik) |
| **B** | Kratos kodla kayıt (`code` registration) | Hesap ancak koddan sonra oluşur | v1.2'de `passwordless_enabled` gerektirir; `mfa_enabled` ile aynı anda açılamaz → 2FA tasarımı ya da şifreli giriş değişir |
| **C** | Önce kod, sonra hesap — kendi backend'imiz: `portfolio-service` kodu gönderir, doğrulanınca Kratos admin API ile kimliği oluşturur | Tam istenen davranış, DB'de yarım satır yok | Kod üretme/saklama/süre/deneme sınırı/şifreyi geçici tutma bizde → en çok iş, en yüksek güvenlik riski |

**Öneri.** A — "kod girilmeden hesap kullanılamaz" garantisi Kratos'tan gelir. "DB'de hiç satır olmasın" şartsa C.

**İlgili.** Planın Görev 3'ü (backend `403 verification_required`) yapılmadı; A seçilirse gereksizleşir. Plan: `docs/superpowers/plans/2026-09-29-otp-2fa-register.md`.

---

## Landing "Fiyat sor" gerçek ölçümle beslenmiyor

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 2 (`mobil-design`)*

**Sorun.** Landing'deki "Fiyat sor" kutusu önbelleği anlatan bir canlandırma: fiyatlar sabit örnek, süreler (önbellek ~2 ms, dış kaynak ~200–280 ms) gerçek mertebede ama ölçülmüş değil. Üzerinde "Canlandırma · gerçek istek değil" yazıyor.

**Neden önemli.** Gerçek süre ve gerçek HIT oranı gösterilebilirse kutu canlandırma olmaktan çıkar, ürünün kendisini kanıtlar.

**Öneri.** market-service'te giriş istemeyen, yalnız 3 sembolle sınırlı, rate limit'li küçük bir uç nokta (`/api/market/demo?symbol=`): fiyat + kaynak (redis/yahoo) + süre döner. Kutu bunu çağırır; uç nokta yoksa bugünkü canlandırmaya düşer.

---

## Teknoloji yazıları: sade dil + eksik 9 teknoloji

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 2*

**Sorun.** 13 teknolojiden yalnız 4'ünün (Giriş görseli, Docker, nginx, GitHub Actions) yazısı var; mevcut yazılar da yazılımcıya göre teknik.

**Öneri.** Her teknoloji aynı dört soruyla, teknik olmayan dille: ne işe yarıyor · neden seçtik (alternatifiyle) · Assay'da nasıl · ne öğrendik. Kod "Teknik ayrıntı" altında kalır. Metinler kullanıcıyla birlikte yazılır — taslakta uydurulmuş ayrıntı kullanılmaz. Veri: `web/src/lib/stack.jsx` + `*Detail.jsx`.

---

## Fiyatlı takvim: 1 yıldan eski tarihler renksiz

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 1 (Varlık Al)*

**Sorun.** Takvimin ısı rengi ve günlük fiyatı `usePriceHistory(…, '1y')`'den geliyor; daha eski yıllar renksiz ve fiyatsız (seçilince tek gün fiyatı ayrıca sorgulanıyor).

**Öneri.** Ay bazında günlük kapanış dönen uç nokta (`/api/market/history?symbol=&month=YYYY-MM`), Redis'te uzun TTL (geçmiş ay değişmez). Takvim görünen aylar için tembel yükler.

---

## Piyasa: hacim filtresi ve "öne çıkanlar" sayfası

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 1 (Piyasa)*

**Sorun.** Borsa panelindeki sıralama çipleri (en çok yükselen / düşen / işlem) tek satır; "hacim liderleri" ve günün diğer öne çıkanları (52 hafta zirvesi, sert hareketler) için yer yok.

**Öneri.** Hacim için açılır filtre (çip yerine). Öne çıkanlar ayrı sayfa (`/market/highlights`), Piyasa kart diliyle.

---

## Masaüstü sidebar yeniden tasarımı

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 1*

**Sorun.** Mobilde alt menü 4 sekmeye indi; masaüstü sidebar (Genel, Keşfet, Kendi kayıtların grupları) mobil kart diliyle uyumsuz.

**Öneri.** Mobil dilin masaüstüne uyarlanması ayrı bir tasarım turu: mockup → onay → uygulama.

---

## Analiz sayfası yeniden tasarımı

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 1*

**Sorun.** Analiz sayfası menülerden kaldırıldı; `/analytics` adresi Özet'e yönleniyor. Eski sayfa kodu silindi (git geçmişinde duruyor).

**Öneri.** Mobil önce, kart diliyle yeniden tasarlanır; hazır olunca yönlendirme kalkar ve menüye döner.

---

## Font kalınlığı gerçek iPhone'da doğrulanmalı

*Eklendi: 2026-10-17 · Güncelleme: 2026-10-31 (font Inter → IBM Plex Sans) · Bağlam: mobil dönüşüm Faz 1 (Task 5)*

**Sorun.** Playwright'ın Windows WebKit'i değişken fontun kalınlık eksenini uygulamıyor (Arial/Georgia kalın, değişken font 700 ince). Kod doğru: `@fontsource-variable/ibm-plex-sans`, `font-weight: 100 700`. Gözlem Inter zamanında yapıldı; Plex de değişken font olduğu için aynı soru geçerli.

**Öneri.** AWS deploy'undan sonra gerçek iPhone Safari'de başlıkların kalın göründüğü kontrol edilir. İnce görünürse statik ağırlık dosyaları (`@fontsource/ibm-plex-sans` 400/600/700) yedek olarak eklenir.

---

## Landing hero başlığı geçici

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 2*

**Sorun.** "Hisse, altın ve döviz. Hepsi tek defterde." ve alt metni yer tutucu olarak kondu.

**Öneri.** Kalıcı metin kullanıcıdan gelir; yalnız `web/src/pages/Landing.jsx` hero değişir.

---

## Açık küçük kararlar

*Eklendi: 2026-10-17 · Bağlam: mobil dönüşüm Faz 1*

- **Kayıtlı varlıkta "Alım ekle":** Varlık takibi'ndeki bir varlığın panelinde yalnız "Satış ekle" var. "Alım ekle" konursa o varlık seçili alım formu açılır (`trackPath` hazır).

---

## kratos.yml'de Kratos'un örnek sırları duruyor

*Eklendi: 2026-10-18 · Bağlam: repo sır taraması*

**Sorun.** `kratos/kratos.yml` → `secrets.cookie` ve `secrets.cipher`, Kratos'un herkesçe bilinen örnek değerlerini içeriyor (`PLEASE-CHANGE-ME…`, `32-LONG-SECRET…`). Compose bunları `KRATOS_SECRETS_COOKIE` / `KRATOS_SECRETS_CIPHER` ile eziyor.

**Neden önemli.** Prod'da değişkenlerden biri eksik kalırsa Kratos hata vermez, bu örnek değerlerle sessizce çalışır. Bu değerler oturum çerezini imzalıyor ve hassas veriyi şifreliyor.

**Öneri.** (1) Secrets Manager `assay/prod/env` içinde ikisinin dolu olduğunu kontrol et. (2) Örnek değerleri `kratos.yml`'den sil — değişken yoksa Kratos açılmaz, hata görünür olur (fail-fast). Dev için `.env.example` açıklaması yeterli.

---

## `.playwright-mcp/` kayıtları repoya girmiş

*Eklendi: 2026-10-18 · Bağlam: repo sır taraması*

**Sorun.** `689df43` commit'iyle Playwright MCP tarayıcı aracının konsol kaydı ve sayfa görüntüsü (`.playwright-mcp/*.log`, `*.yml`) repoya girdi; `mobil-design` ve `test`'te var. İçerik zararsız (giriş yönlendirme ekranı) ama repoya ait değil; ileride oturum açık sayfaların görüntüleri de girebilir.

**Öneri.** Kök `.gitignore`'a `.playwright-mcp/` ekle, `git rm -r --cached .playwright-mcp` ile takipten çıkar (dosyalar diskte kalır).

---

## `.env.example`'daki bağlantı metinleri kontrol edilmeli

*Eklendi: 2026-10-18 · Bağlam: repo sır taraması*

**Sorun.** `DB_CONNECTION_STRING` örneğinde şifre alanı dolu (4 karakter). Muhtemelen yer tutucu ama doğrulanmadı. Geçmişte bu dosyaya gerçek bir anahtar yazılıp geri alınmıştı.

**Öneri.** Dosyayı açıp şifre ve host alanlarının yer tutucu olduğunu gözle doğrula (`<sifre>` gibi açıkça yer tutucu bir biçime çevir). Gerçek değer çıkarsa: o sırrı döndür (rotate) ve geçmişten temizlemeyi değerlendir.

---

## Piyasa kartları ayrı veri serisinden besleniyor

*Eklendi: 2026-10-19 · Bağlam: grafik veri kaynakları incelemesi*

**Sorun.** Varlık takibi kartları ve varlık panelindeki mum grafiği `usePriceHistory` (`/api/market/history`) kullanıyor; Piyasa kartları (Borsa, Altın & Döviz) ise `/api/market/overview` içindeki ayrı `spark` serisini. İki yol farklı hesaplıyor: overview'da altının 1 aylık serisi **bütün günler bugünün** USD/TL kuruyla gram TL'ye çevriliyor; history'de **her gün kendi kuruyla**. Piyasa kartındaki altın grafiği panelin grafiğinden biraz farklı görünebiliyor.

**Öneri.** Piyasa kartlarını da `usePriceHistory`'ye geçir (XU100.IS ve XAU, `1mo` veya `1y`). İki yer tek kaynaktan beslenir, altın farkı kaybolur, React Query önbelleği paylaşılır. Bedeli: Piyasa açılışında iki ek istek (önbellekten gelir). Sonra `MarketOverviewService`'teki `Spark` üretimi kaldırılabilir — kullanılan başka yer yoksa.

---

## Varlık takibi kartı: sayı kullanıcının, grafik endeksin

*Eklendi: 2026-10-19 · Bağlam: Varlık takibi Hisse kartı ile Piyasa Borsa kartı karşılaştırması*

**Sorun.** İki kart da BIST 100 çiziyor ama farklı aralıkta ve farklı anlamda:

| | Piyasa / Borsa | Varlık takibi / Hisse |
|---|---|---|
| Büyük sayı | BIST 100 endeks puanı | Kullanıcının hisselerinin TL değeri |
| Yüzde | Günlük değişim (önceki kapanışa göre) | Gerçekleşmemiş K/Z (maliyete göre, `summarizeCategories`) |
| Grafik | BIST 100, `1mo` (~22 nokta, `spark`) | BIST 100, `1y` (~250 nokta, `usePriceHistory`) |

Varlık takibi kartında değer ve yüzde kullanıcının, hemen altındaki grafik endeksin (`CATEGORY_SERIES` — bilinçli karar, kartta "BIST 100 · son 1 yıl" etiketi var). Okuyan grafiği kendi varlıkları sanabilir; DESIGN.md veri dürüstlüğü açısından zayıf nokta. Altın ve Döviz kartları için de aynısı geçerli.

**Seçenekler.**

| | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| **A** | Olduğu gibi bırak | İş yok; etiket durumu söylüyor | Yanlış okuma riski sürer |
| **B** | Aralıkları eşitle (ikisi de `1mo` veya `1y`) | Görsel tutarlılık; yukarıdaki "ayrı veri serisi" maddesiyle birlikte yapılabilir | Anlam farkı (kayıtlar ve endeks) çözülmez |
| **C** | Karta kayıtların gerçek değer serisi | En dürüst; sayı, yüzde ve grafik aynı şeyi anlatır | Backend'de kayıtların günlük değer geçmişi yok — işlem geçmişi + tarihsel fiyatlarla hesaplanmalı ya da günlük anlık görüntü (snapshot) tutulmalı; büyük iş |

**Öneri.** Kısa vadede B (tek kaynak maddesiyle beraber); C ayrı bir tasarım turu.

---

## Servisler arası kimlik doğrulama yok (güvenilir ağ modeli)

*Eklendi: 2026-10-19 · Bağlam: servisler arası iletişim incelemesi*

**Güncelleme (2026-12-29).** İki önlem uygulandı. (a) market-service çağıran servisi `X-Internal-Key` başlığıyla tanır (`INTERNAL_API_KEY`; `/internal` yolları dahil). Kullanıcı oturumu kontrolü aynen durur. "İstek süreleri yüksek" maddesindeki 3. seçeneğin ön koşulu market-service için karşılandı. (b) Önlem 2 (Redis şifresi) yalnız dev'de uygulandı; prod'da açık. Aşağıdaki "Durum" metni bu iki değişiklikten öncesini anlatır; öteki servislerin `/internal` uçları ve önlem 1, 3, 4 hâlâ açık.

**Durum.** Bütün container'lar tek Docker ağında; dışarıya yalnız nginx açık (prod'da 443, yalnız Cloudflare). İçeride servis kimliği yok: nginx → portfolio-service, portfolio-service → market-service, servisler → Kratos `whoami` kullanıcı çerezini iletip kullanıcı düzeyinde doğrulanıyor; servisin kendisi kanıtlanmıyor. Compose'taki `expose` bir kısıtlama değildir — ağdaki her container her porta ulaşır.

**Neden önemli.** Bugün doğrudan açık yok; risk bir container ele geçirilirse (ör. bağımlılık açığı) **yanal hareket**: içeriden Kratos yönetim API'si (4434, kimlik doğrulaması yok — kullanıcıları listeleme/silme/değiştirme) ve şifresiz Redis (sahte fiyat yazma). Kodda 4434'ü kullanan hiçbir servis yok.

**Önlemler (öncelik sırasıyla).**

| # | Önlem | Etki | İş |
|---|---|---|---|
| 1 | Kratos yönetim API'sini container içine kapat (`serve.admin.host: 127.0.0.1`) | Kullanılmayan en tehlikeli kapı kapanır | Çok küçük (kratos.yml) |
| 2 | Redis'e şifre (`requirepass`) | Yetkisiz okuma/yazma engellenir | Küçük (compose + iki servisin bağlantı ayarı + Secrets Manager) |
| 3 | Docker ağlarını ayır (Kratos yalnız ihtiyacı olanlarla, Redis yalnız servislerle) | Yanal hareket alanı daralır | Orta |
| 4 | Servisler arası karşılıklı TLS (mTLS) | "Sıfır güven" modeli | Büyük; bu ölçekte gereksiz |

**Öneri.** 1 ve 2 yapılsın; 3 ve 4 ölçek büyürse. Not: dev'de `docker-compose.override.yml` 4434'ü host'a açıyor; 1 uygulanınca dev'de de kapanır, gerekirse yalnız dev'de açık bırakılır.

---

## Aktif oturumlar listesi ve yeni cihaz bildirimi

*Eklendi: 2026-10-19 · Bağlam: aynı hesaba iki cihazdan giriş sorusu*

**Durum.** Kratos bir hesabın aynı anda birden fazla oturumuna izin veriyor (her cihaz kendi çerezi). Bu beklenen davranış; kullanıcı ise hangi cihazların açık olduğunu göremiyor ve yeni bir cihazdan girildiğinden haberi olmuyor.

**Karar (2026-10-19).** Girişte diğer cihazları otomatik çıkarmak **yok** — Assay bir takip uygulaması (para/emir yok), giriş zaten şifre + e-posta kodu; otomatik atma güvenlikten çok kullanım zorluğu getirir ve saldırganla "birbirini atma" yarışına döner. Onun yerine görünürlük:

1. **Aktif oturumlar** (Menü → Güvenlik): cihaz/tarayıcı, yaklaşık konum, son etkinlik; "Bu cihaz" etiketi; satır başına "Çıkış yap" ve toplu **"Diğer cihazlardan çıkış yap"**. Kratos hazır sağlıyor: `GET /sessions` (diğer oturumlar), `DELETE /sessions/{id}`, `DELETE /sessions` (mevcut hariç hepsi). Cihaz bilgisi oturumun `devices` alanından (user agent, IP, konum).
2. **Yeni cihazdan giriş e-postası:** "Hesabına yeni bir cihazdan girildi — sen değilsen diğer cihazlardan çık ve şifreni değiştir." Kratos'ta hazır değil: login `after` hook'unda `web_hook` ile portfolio-service'e bildirim (Kratos → `/internal/...`, API anahtarlı), servis cihazı daha önce görüp görmediğine bakıp Resend ile e-posta gönderir.

**Not.** "Yeni cihaz" tanımı (user agent + IP alt ağı mı, çerez tabanlı cihaz kimliği mi) tasarımda netleşmeli; yanlış tanım her girişte e-posta üretir.

---

## Enstrüman listesi (Faz 2): ertelenen inceleme bulguları

*Eklendi: 2026-10-23 · Bağlam: enstrüman kimliği Faz 2 kod incelemesi (`test`, `835852b`). Spec: `docs/superpowers/specs/2026-10-21-enstruman-kimligi-design.md` §4.4*

### 1. Bellek yenileme hatası yanlış raporlanıyor

**Sorun.** Senkron `SaveChangesAsync` ile yazdıktan hemen sonra `InstrumentCatalog.ReloadAsync` hata verirse (Neon bağlantısı iki sorgu arasında koparsa) log "Instrument sync failed" der; ama veri ve son senkron zamanı zaten yazılmıştır. Bellek bir sonraki senkrona ya da yeniden başlatmaya kadar eski listeyle kalır, açılış kontrolü bunu kaçırılmış saymaz.

**Neden önemli.** Düşük olasılık; etkisi bir günlük eski liste ve yanıltıcı log.

**Öneri.** Belleği veritabanından yeniden okumak yerine senkronun elindeki birleşik listeden kur; ya da reload'u ayrı `try/catch` ile sarıp "yazıldı, bellek yenilenemedi" diye ayrı logla ve kısa süre sonra yeniden dene.

### 2. Arama her istekte isimleri yeniden normalize ediyor

**Sorun.** `SymbolSearchService` her aramada ~16.600 kaydın ismini diakritik-duyarsız biçime çeviriyor (her biri yeni string). Ölçülmedi; tahminen birkaç milisaniye.

**Neden önemli.** Bugün önemsiz; trafik artarsa gereksiz CPU ve bellek tahsisi.

**Öneri.** Normalize edilmiş isim (ve takma ad) `ReloadAsync` sırasında `InstrumentCatalog` snapshot'ında bir kez hesaplanır; arama hazır değeri kullanır.

### 3. Twelve Data API anahtarı URL'de

**Sorun.** `TwelveDataClient` anahtarı query string'de gönderiyor (`?apikey=`). Kodumuz URL'yi loglamıyor; ama `LOG_LEVEL_FRAMEWORK=Information` açılırsa `System.Net.Http.HttpClient` logları istek adresini yazabilir (.NET 9'un sorgu dizisini maskeleyip maskelemediği doğrulanmadı). Faz 2'den önce de böyleydi.

**Neden önemli.** Teşhis için log seviyesi açıldığında sır loga düşebilir (LOGGING.md §4 hassas veri yasağı).

**Öneri.** Anahtarı `Authorization: apikey <anahtar>` header'ıyla gönder (Twelve Data destekliyor); URL'de sır kalmaz.

---

## Veri kaynağı ve "yatırım tavsiyesi değildir" satırı

*Eklendi: 2026-10-23 · Bağlam: veri lisansları konuşması*

**Sorun.** Landing footer'ında yalnız `FİYATLAR GECİKMELİ OLABİLİR · YATIRIM TAVSİYESİ DEĞİLDİR` var (`web/src/pages/Landing.jsx:573`); veri kaynakları yazmıyor. Giriş yapılan panelde (fiyatların asıl görüldüğü yer) hiçbir uyarı yok.

**Neden önemli.** Kaynağı belirtmek dürüst bilgilendirme ve veri sağlayıcılarının atıf beklentisine uyum; "yatırım tavsiyesi değildir" ifadesi kullanıcıyı yanlış beklentiden korur.

**Öneri (kullanıcıyla konuşuldu).** Metin: *"Veriler: Yahoo Finance, Twelve Data, Frankfurter. Fiyatlar gecikmeli olabilir. Yatırım tavsiyesi değildir."* (Frankfurter döviz kurlarının kaynağı.)
1. Landing: mevcut footer satırı bu metinle değişir, stil aynı kalır (mono, `text-micro`, soluk, büyük harf).
2. Panel (`web/src/components/Layout.jsx`): `<main>` içinde sayfa içeriğinin altına aynı stilde tek satır; mobil alt menünün altında kalmaz. Metin `LanguageContext` ile TR + EN.

Uygulamadan önce DESIGN.md okunur.

---

## Herkese açık kayıt: KVKK yükümlülükleri

*Eklendi: 2026-10-23 · Bağlam: projenin AWS'de herkese açık olması sorusu*

> **Güncelleme (2026-11-29):** Kayıt yalnız davetle. Herkese açık kayıt yok, kapsam daraldı. Davet formu ad, soyad, e-posta ve isteğe bağlı not topluyor; telefon artık hiçbir yerde alınmıyor. Formdaki KVKK onayı için aydınlatma metni yine gerekli.

**Sorun.** Kayıt herkese açık; e-posta ve portföy verisi işleniyor. Aydınlatma metni, gizlilik politikası ve hesap silme yok; veriler yurt dışında duruyor (Neon, AWS, e-posta için Resend).

**Neden önemli.** Başkalarının kişisel verisini işleyen site KVKK kapsamına girer. Yalnızca bir metin eklemek yetmez; yükümlülükler verinin fiilen nasıl işlendiğine bakar. Hukuki görüş değildir; kesinleştirmek için hukukçu ya da hazır KVKK şablonu.

**Yapılacaklar (öncelik sırasıyla).**

| # | Yükümlülük | Durum / iş |
|---|---|---|
| 1 | **Aydınlatma metni + gizlilik politikası** (hangi veri, amaç, süre, kimlerle paylaşılıyor, haklar) | Yok. Sayfa eklenir, kayıt ekranından link verilir. |
| 2 | **Yurt dışına aktarım** (KVKK md. 9, 2024 değişikliği: yeterlilik kararı ya da standart sözleşme gibi uygun güvenceler) | Neon, AWS, Resend yurt dışında. En kritik madde; metinle çözülmez. Hukukçu ile netleştirilmeli. |
| 3 | **İlgili kişi hakları** (md. 11: verisini görme, silme) | Hesap silme yok. Kratos kimliği + portföy verisi + işlemler + Claude kayıtları (`ClaudeCalls`) birlikte silinmeli. |
| 4 | **Açık rıza** | Hizmetin çalışması için gereken veride büyük ihtimalle gerekmez (sözleşmenin ifası). Pazarlama e-postası gibi ek kullanım eklenirse gerekir. |
| 5 | **Veri güvenliği + ihlal bildirimi** | Kratos, 2FA, şifreleme var. İhlalde Kurul'a bildirim süreci yazılı olmalı. |
| 6 | **VERBİS kaydı** | Küçük ölçekte muhtemelen muaf; kontrol edilir. |

**Kısa vadeli alternatif.** Yükümlülükler tamamlanana kadar kaydı kapatmak ya da davetle sınırlamak; site "kişisel proje" olarak kalır.

---

## Veri lisansları (herkese açık / ticari kullanımdan önce)

*Eklendi: 2026-10-23 · Bağlam: enstrüman listesini veritabanında tutmanın yasallığı sorusu*

**Durum.** Kaynakların lisans durumu:
- **Twelve Data (enstrüman listesi), ücretsiz plan.** Şartlar (twelvedata.com/terms): saklama yalnız iç kullanım için (§2.2a). Son kullanıcıya göstermek "redistribution / external display" sayılır ve plan ya da ek izin ister (§2.2b, §2.2e). Ücretsiz katmanda ticari kullanım yasak (§2.3l). Abonelik bitince veriler 30 gün içinde silinir (§16.2a).
- **Yahoo Finance (fiyatlar).** Kullanılan `query1.finance.yahoo.com/v8/finance/chart` resmi API değil; anahtar ve sözleşme yok. Yahoo her an değiştirip engelleyebilir; bulut IP'leri daha sık engellenir. İzinsiz ticari kullanım risklidir.
- **Frankfurter (döviz).** Açık kaynak, ECB referans kurları; risk düşük.
- **BIST verisi.** Üçüncü kişilere dağıtımı (özellikle anlık) Borsa İstanbul lisansına tabi.
- **Borsa İstanbul endeks bileşen dosyası (BIST 30/100 üyeliği).** `borsaistanbul.com/datum/hisse_endeks_ds.csv`, ayardaki aralıkla (`BIST_SYNC_CRON`, `BIST_MAX_AGE_DAYS`) indirilip veritabanında tutuluyor (2026-11-16; ayarlar 2026-12-07). Sitenin "Telif Hakkı ve Çekince İhbarı": bilgiler "sadece bilgi edinme amacıyla" kullanılabilir; yazılı izin olmadan kopyalanamaz, saklanamaz, dağıtılamaz. Herkese açılmadan önce Borsa İstanbul'dan yazılı izin.

**Neden önemli.** Kişisel ve az trafikli projede pratik risk düşük; en olası sonuç Yahoo'nun engellemesi ya da Twelve Data'nın anahtarı kapatması (teknik kesinti). Herkese açık ya da ticari ürün olursa izinsiz veri kullanımı somut hukuki risk olur.

**Öneri.** Herkese açık büyüme veya para kazanma kararından önce: (1) fiyatlar için lisanslı kaynak (ör. Twelve Data ücretli planı fiyat da veriyor), (2) Twelve Data redistribution hakkı, (3) BIST gecikmeli veri koşullarının kontrolü, (4) hukukçu görüşü.

---

## Girişte 2FA adımı, portfolio-service cevap vermezse atlanıyor (fail open)

*Eklendi: 2026-10-23 · Bağlam: Faz 1 deploy'unda portfolio-service çökükken giriş denendi*

**Sorun.** Şifre adımından sonra frontend 2FA'nın gerekip gerekmediğini `GET /api/auth/options` ile sorar ([Login.jsx:136-142](../../web/src/pages/Login.jsx#L136-L142)). İstek başarısız olursa `options = null` olur, kod bunu "2FA gerekmiyor" sayar ve `/overview`'a yönlendirir. Kullanıcı e-posta kodu girmeden panele girmiş görünür.

**Şu anki etkisi.** Veri sızmaz: portfolio-service ve market-service aal2 olmayan her isteğe 403 `aal2_required` döner; servis ayağa kalkınca ilk API isteği kullanıcıyı `/login?aal2=1` kod adımına gönderir. Sorun, arayüzün yanlış izlenim vermesi ve güvenlik kontrolünün hata durumunda açık kalması.

**Öneri.** Fail closed: `/api/auth/options` cevap vermezse yönlendirme yapılmaz; "Giriş şu an tamamlanamıyor, biraz sonra tekrar deneyin" hatası gösterilir. Login.jsx'te birkaç satır.

---

## İstek süreleri yüksek: sürenin çoğu Kratos oturum kontrolü

*Eklendi: 2026-10-23 · Ölçüldü: 2026-12-23 (istek izleri, `LOGGING.md` §12)*

**Sorun.** Her istek veriyi hazırlamadan önce oturum kontrolünü bekliyor. Kontrol bir istekte iki kez yapılıyor: önce portfolio-service, sonra market-service.

**Ölçüm.** `GET /api/market/history/XU100`, toplam 1050 ms:

| Adım | Süre | Pay |
|---|---|---|
| Kratos `whoami`, portfolio-service sorar | 446 ms | %42 |
| Kratos `whoami`, market-service sorar | 448 ms | %43 |
| Yahoo (asıl veri) | 108 ms | %10 |
| Diğer | 48 ms | %5 |

Veri Redis'te hazırken bile `GET /api/market/overview` 902 ms sürdü; 888 ms'si iki `whoami` idi.

**Sebep.** Bir `whoami`, Kratos içinde art arda üç veritabanı adımıdır: oturum, kimlik, kimliğin adresleri. Neon `us-east-1` bölgesinde olduğu için her adım yaklaşık 145 ms sürer. 3 × 145 = 435 ms. Kratos'un kendi işi 1 ms'nin altındadır.

**Seçenekler.**

| # | Önlem | Beklenen etki | Bedel |
|---|---|---|---|
| 1 | `whoami` sonucunu kısa süre (ör. 30 sn) Redis'te tut | Süre içindeki isteklerde iki kontrol de kalkar, ~890 ms azalır | Çıkış ve oturum iptali en çok o süre kadar geç yansır. 2FA seviyesi de önbelleğe girer; giriş adımında temizlenmeli |
| 2 | Neon'u `eu-central-1`'e taşı | Her veritabanı adımı kısalır; yalnız oturum değil bütün sorgular hızlanır | Veritabanı taşıma işi. Prod sunucusu zaten Frankfurt'ta |
| 3 | market-service oturumu yeniden sormasın, portfolio-service'e güvensin | İstek başına ~445 ms azalır | market-service korumasız kalır; önce "Servisler arası kimlik doğrulama yok" maddesi çözülmeli |
| 4 | İşlem kurunu alım cevabından sonra arka planda doldur | Yalnız alım (`POST /api/assets/buy`) kısalır | Kur kısa süre boş kalır |

**Öneri.** Önce 2, sonra gerekirse 1. Neden: 2 asıl sebebi çözer ve güvenlikten ödün vermez. Taşımadan sonra yeniden ölç; `whoami` 50 ms'nin altına inerse 1'e gerek kalmaz.

**Nasıl ölçülür.** Grafana → "2 · Servis" → "Son istekler" → bir isteğin zaman çizgisi. Log satırında `KratosMs` alanı.

---

## Fiyat süresi dolunca ilk kullanıcı Yahoo'yu bekliyor

*Eklendi: 2026-12-23 · Bağlam: istek izleri kurulumu (`LOGGING.md` §12)*

**Sorun.** Fiyatlar Redis'te 5 dakika tutulur. Süre dolunca Piyasalar'a ilk giren kullanıcı, bütün fiyatların Yahoo'dan yeniden çekilmesini bekler.

**Ölçüm.** `GET /api/market/overview`, market-service süresi:

| Durum | Yahoo çağrısı | Yahoo bekleme | Toplam |
|---|---|---|---|
| Süre dolmuş | 32 | 760 ms | 1207 ms |
| Redis'te hazır | 0 | 0 | 451 ms |

**Ek sorun.** Süre dolduğu anda iki kullanıcı birden girerse ikisi de aynı fiyatları ayrı ayrı çeker. Aynı anda en fazla 8 çağrı sınırı (`MaxParallelQuotes`) istek başınadır, ortak değildir. Yahoo resmî bir API değildir; çok istek engellenmeye yol açabilir.

**Seçenekler.**

| # | Önlem | Etki | Bedel |
|---|---|---|---|
| 1 | Süresi dolan veriyi hemen göster, arkada yenile | Kimse beklemez | Kullanıcı bir kez biraz eski fiyat görür. Üst sınır gerekir (ör. en çok 15 dk eski) |
| 2 | Borsa açıkken 5 dakikada bir arka planda yenile | Kimse beklemez, fiyat hep taze | Kimse bakmasa da Yahoo'ya istek gider |
| 3 | Aynı fiyatı isteyen ikinci isteği birincinin cevabına bağla | Çift çağrı kalkar | İlk kullanıcı yine bekler |

**Durum (2026-12-24).** 3 yapıldı (`market-service/Caching/CacheStore.cs`): aynı kaydı aynı anda isteyen istekler kaynağa tek çağrı yapar. Kural tek market-service kopyası içindir; birden çok kopya ayrı ayrı çeker.

**Öneri.** 1 kaldı; aynı dosyadadır.

**Sıra.** Oturum kontrolünden sonra. Neden: oturum her istekte ~890 ms bekletir, bu ise 5 dakikada bir ~760 ms.

---

## `Transactions` tablosundaki kolonlar gözden geçirilmeli

*Eklendi: 2026-10-23 · Bağlam: Faz 1 sonrası işlem tablosu kontrolü*

**Sorun.** Tablo 19 kolona çıktı. Bir kısmı başka kolonlardan türetilebiliyor, bir kısmı hiçbir yerde kullanılmıyor. Kod taramasındaki ilk gözlemler:

| Kolon | Gözlem |
|---|---|
| `Amount` | `Quantity × UnitPrice` ile aynı; türetilebilir |
| `Category` | `AssetType`'ın metin hali (`"Stock"`). İşlemde ayrı bir `AssetType` yok; kimlik bu kolondan okunuyor |
| `Description` | Otomatik üretilen metin (`"LINK alış: 100 x 45 TRY"`); diğer kolonlardan türetilebilir. Arama filtresi bunun üzerinde çalışıyor |
| `Tags` | Model, DTO ve filtrede var; ekranda hiçbir yerde kullanılmıyor, yazan bir akış yok |
| `UpdatedAt` | Yalnızca oluşturulurken atanıyor; işlem güncellenmediği için hep `CreatedAt` ile aynı |
| `Market`, `UsdTryRate`, `PriceSource` | Faz 1'de eklendi; kararlar spec §4.12'de |

**Neden önemli.** Türetilebilen kolon, kaynağıyla çelişebilir (ör. `Amount` ≠ `Quantity × UnitPrice`). Kullanılmayan kolon, okuyanı "bu ne için?" diye düşündürür.

**Dikkat.** Kolon silmek geri alınması zor bir işlem: migration'da `Down` metodu kolonu geri getirir, ama içindeki veriyi getirmez. Önce her kolonun gerçekten kullanılmadığı doğrulanmalı; gerekirse silmeden önce veri yedeklenmeli.

**Öneri.** Kolon kolon karar: tut / türet (DTO'da hesapla) / sil. `Tags` ve `UpdatedAt` en güçlü silme adayları.

---

## WSL'de Docker imaj ve volume birikimi

*Eklendi: 2026-10-31 · Bağlam: `docker images` / `docker volume ls` incelemesi (WSL runner, `~/actions-runner/_work/Assay/Assay`)*

**Sorun.** Diskte kullanılmayan Docker kalıntıları birikiyor:
- **İmajlar:** `assay-market-service:latest`, `assay-portfolio-service:latest`, `assay-web:latest` (~780 MB) kullanımda değil (`docker images`'ta `U` işareti yok). Deploy workflow'u `local/assay/*:dev` adlarını kullanıyor; bunlar büyük ihtimalle elle yapılan eski `docker compose build`'lerden kalma. `postgres:16-alpine` da veritabanı Neon'a taşınmadan önceki dönemden kalmış olabilir.
- **Volume'lar:** `docker volume ls` çok sayıda isimsiz (anonim) volume gösteriyor. Kaynağı: `redis:alpine` imajı `VOLUME /data` tanımlıyor; compose dosyasında isimli volume olmadığı için Redis container'ı her yeniden oluştuğunda (deploy, `down` + `up`) yeni bir anonim volume açılıyor, eskisi sahipsiz kalıyor.

**Neden önemli.** WSL'in sanal diski (`ext4.vhdx`) kendiliğinden küçülmez; biriken imaj ve volume'lar Windows diskini de doldurur. Birikim her deploy'da sürüyor.

**Dikkat.** CI araç imajları (`trivy`, `hadolint`, `actionlint`, `gitleaks`) `U` göstermez ama gereklidir: pipeline onları `docker run --rm` ile çalıştırıyor, silinirse her çalıştırmada yeniden indirilir. Kalıcı verinin tamamı Neon'da; Redis yalnızca önbellek, sahipsiz Redis volume'larını silmek veri kaybettirmez.

**Seçenekler.**
1. **Tek seferlik elle temizlik:** `docker volume ls -f dangling=true` ile kontrol → `docker volume prune` (yalnız sahipsiz anonim volume'lar; `-a` kullanılmaz). Kullanılmayan imajlar adıyla `docker rmi`.
2. **Birikimi kaynağında kesmek:** Redis'e compose'da isimli volume vermek (ör. `redis-data:/data`) ya da önbellek olduğu için kalıcılığı kapatmak. Böylece her deploy yeni volume açmaz.
3. **Otomatik temizlik:** Deploy workflow'unun sonuna `docker image prune -f` (yalnız etiketsiz/dangling imajlar) eklemek.

**Öneri.** Önce 1 (bir kez, kontrol ederek), ardından 2 — birikimin sebebi bu. 3 yalnız etiketsiz imajlar için güvenli; volume'lar için otomatik prune önerilmez.

---

## API hata cevaplarının şekli servisler arasında farklı

*Eklendi: 2026-10-31 · Bağlam: hata mesajlarının dil standardı (backend hep İngilizce; kullanıcı metni web'de `code` ile TR/EN çevrilir — `web/src/lib/apiError.js`)*

**Sorun.** Dil birleştirildi, şekil birleştirilmedi:

| Servis | Şekil |
|---|---|
| portfolio-service, asset uç noktaları | `{ "error": { "code", "message", "params"? } }` |
| portfolio-service, `AuthOptionsController` | `{ "error": "auth_misconfigured", "message" }` |
| market-service | `{ "error": "Unsupported market" }` (yalnız metin, kod yok) |

**Neden önemli.** İstemci her uç nokta için farklı okuma yazmak zorunda kalır; web'in ortak yardımcısı yalnız ilk şekli anlıyor. market-service cevaplarını kullanıcı görmüyor (yalnız portfolio-service okuyor), bu yüzden acil değil.

**Öneri.** Tek şekil: `{ "error": { "code", "message", "params"? } }`, `code` BÜYÜK_HARF_ALT_ÇİZGİ, `message` İngilizce ve yalnız teşhis için. Kural `docs/10-standards/` altına kısa bir "API hata cevabı" standardı olarak yazılır; ardından iki aykırı yer bu şekle getirilir.

---

## Hisse alımında para birimi enstrümanınkiyle karşılaştırılmıyor

*Eklendi: 2026-10-31 · Bağlam: enstrüman kimliği Faz 3 (alım kilidi) incelemesi*

**Sorun.** Alımda kullanıcı TRY ya da USD seçiyor; enstrümanın kendi para birimine (`/instrument` cevabındaki `currency`: BIST=TRY, US=USD) bakılmıyor. Örneğin AAPL TRY ile kaydedilebiliyor. Web, aramadan seçilen hissenin para birimini forma dolduruyor ama kullanıcı değiştirebiliyor; sunucu kontrol etmiyor.

**Neden önemli.** Bilinçli bir tercih olabilir (kullanıcı TRY maliyetini takip etmek istiyor), ama spec'te karar yok. Yanlışlıkla seçilen para birimi K/Z hesabını yanıltır.

**Seçenekler.** 1) Serbest bırak, spec'e "bilinçli" diye yaz. 2) Alım kilidi para birimini de dayatsın: hisse yalnız kendi para birimiyle alınır.

**Öneri.** Önce kararı ver (kullanıcı ihtiyacı); 2 seçilirse kilit zaten `/instrument` cevabını aldığı için kontrol tek satır.

---

## Yahoo istemcisi "sembol yok" ile "Yahoo'ya ulaşılamadı"yı ayırmıyor

*Eklendi: 2026-10-31 · Bağlam: enstrüman kimliği Faz 3, `/instrument` uç noktası*

**Sorun.** `YahooFinanceClient.GetQuoteAsync` hem sembol bulunamadığında hem istek hata verdiğinde (limit, zaman aşımı, ağ) `null` döner; hata yakalanıp yutuluyor. Bu yüzden `/instrument` fiyat `null` olduğunda hangisi olduğunu bilemiyor ve iki durumda da 503 dönüyor (karar 2026-10-31, spec §4.6).

**Neden önemli.** Listede olup Yahoo'da hiç bulunmayan bir sembol kullanıcıya sürekli "şu an doğrulanamıyor, sonra dene" gösterir; doğrusu "desteklenmiyor"dur. Nadir, ama yanıltıcı.

**Öneri.** İstemci iki durumu ayırsın (ör. sonuç türü: bulundu / bulunamadı / hata). Sonra `/instrument`: bulunamadı → 404, hata → 503.

---

## Arka plan senkronlarının hataları kimseye haber vermiyor

*Eklendi: 2026-11-16 · Bağlam: BIST 30/100 üyeliğini resmî kaynaktan alma (spec `docs/superpowers/specs/2026-11-16-bist30-resmi-liste-design.md`)*

**Sorun.** Endeks bileşen senkronu kaynak okunamazsa `Warning` yazar (eskime `Error`'u 2026-12-07'de kaldırıldı; job her çalışmada yalnız ne yaptığını `Information` ile yazar); Twelve Data senkronu da sorunlarını yalnızca loga yazar. Log için alarm yok; kurulu tek alarm bütçe alarmı (`LOGGING.md`).

**Neden önemli.** "BT müdahale etsin" kararı ancak biri logu görürse işler. Ekran son listeyi göstermeye devam ettiği için sorun kullanıcı tarafında fark edilmez; liste sessizce eskiyebilir.

**Durum (2026-12-23).** Dev'de çözüldü: Grafana alarmı e-posta gönderir (`LOGGING.md` §11). Prod'da hâlâ açık.

**Öneri.** Prod'da aynı koşullar için CloudWatch metric filter + e-posta, Terraform ile.

---

## AWS prod: sağlık uç noktası ve prod'da test araçları

*Eklendi: 2026-11-23 · Bağlam: AWS'de prod'u test etme araçları sohbeti (öğrenme amaçlı; AWS yol haritasıyla birlikte ele alınır)*

**Sorun.** İki .NET servisinde `/health` uç noktası yok. `KratosMiddleware` yalnızca `/api/auth/options` yolunu muaf tutar; `/health` eklenirse cookie'siz istek 401 alır. ALB ve ECS sağlık denetimi cookie göndermez, servisi hep "sağlıksız" sayar. Prod'u deploy sonrası ve sürekli denetleyen bir test de yok; Playwright yalnızca öğrenme notunda (`docs/40-learning/PLAYWRIGHT-LEARNING.md`), backend'de test projesi görünmüyor.

**Neden önemli.** Sağlık uç noktası yoksa ALB çöken veya takılan kopyaya istek göndermeyi sürdürür; ECS onu yeniden başlatamaz. Deploy sonrası kontrol olmadan bozuk sürüm kullanıcıdan önce fark edilmez.

**Yapılacaklar, bu sırayla.**

| # | İş | Not |
|---|---|---|
| 1 | `portfolio-service` ve `market-service`'e `/health` (`AddHealthChecks` + `MapHealthChecks`) | `KratosMiddleware`'e muafiyet gerekir. Önce yalnızca "canlı mı" (liveness); sonra veritabanı/Redis kontrolüyle "hazır mı" (readiness). Kratos hazır verir: `/health/alive`, `/health/ready` |
| 2 | Deploy sonrası smoke test (bash + `curl`) | 5–10 dk'lık hızlı kontrol: giriş sayfası, API, Kratos. Başarısızsa önceki sürüme dön. `deploy/scripts/` ve `PIPELINE-SECURITY.md` ile birlikte |
| 3 | Playwright ile giriş → portföy akışı | Prod'da ayrı test kullanıcısı kullan; gerçek veriye dokunma; testin yazdığı kaydı sil |
| 4 | Sentetik izleme: CloudWatch Synthetics (canary) | Zamanlanmış betik, uygulamayı kullanıcı gibi gezer, alarma bağlanır. Alternatif: Checkly, UptimeRobot (yalnızca URL yoklar) |
| 5 | k6 ile yük testi | **Prod'da değil, staging'de.** Prod'da Twelve Data ücretsiz limitini tüketir ve gerçek kullanıcıyı etkiler. AWS'in yük testi politikasını yapmadan önce kontrol et |

**Not.** 4. adımın alarmı, "Arka plan senkronlarının hataları kimseye haber vermiyor" maddesindeki log alarmıyla aynı CloudWatch altyapısını kullanır; ikisi birlikte planlanabilir. `/api/system/status` (durum şeridi, `SystemController`) ALB sağlık denetimi olarak kullanılamaz: `KratosMiddleware` yüzünden kimlik doğrulama ister. Ama içindeki `SELECT 1` veritabanı ping'i, 1. adımdaki readiness kontrolüne örnek olur.

---

## Enstrüman senkronu: 2026-11-13 Neon incelemesi bulguları

*Eklendi: 2026-11-14 · Bağlam: 2026-11-13 21:51 UTC senkronunun Neon'da incelenmesi (54 satır değişti, hepsi US)*

### 1. Test sembolü `PTEST` aktif listeye girdi

**Sorun.** Twelve Data NASDAQ listesi `PTEST` sembolünü veriyor (adı da `PTEST`). Bu, Nasdaq'ın sistem testi için kullandığı sahte bir semboldür. `InstrumentSyncer.Filter` tür ve biçim filtresinden geçirdi; satır şimdi aktif.

**Neden önemli.** Kullanıcı aramada gerçek olmayan bir sembol görebilir ve alım deneyebilir. Fiyatı yoktur.

**Öneri.** `Filter`'a bilinen test sembolleri için küçük bir dışlama listesi ekle (ör. `PTEST`, Nasdaq'ın `ZVZZT`/`ZWZZT`/`ZXZZT` test sembolleri). Listedeki semboller bir sonraki senkronda pasife çekilir.

### 2. BIST kaynağı boş dönerse senkron yine "tamamlandı" sayılıyor

**Sorun.** BIST satırlarının son değişikliği 2026-10-23 (ilk yükleme); üç haftada hiç değişmedi. Neden doğrulanmadı: liste gerçekten sabit olabilir ya da BIST kaynağı her senkronda boş dönüyor olabilir. Kod bir kaynak boş dönünce yalnız Warning yazıp diğer kaynaklarla devam ediyor ve `LastCompletedAt`'i güncelliyor. Bu yüzden tek kaynağın sürekli başarısız olması sessiz kalır.

**Neden önemli.** BIST'te yeni halka arzlar aramaya hiç girmez ve kimse fark etmez.

**Öneri.** Önce doğrula: bir sonraki senkronun `Instrument sync completed ... sources:` log satırında `BIST stock: ok(655)` mı yoksa `failed` mı yazıyor bak. Başarısızsa nedeni bul. Kalıcı çözüm için kaynak başına "son başarılı senkron" zamanı tut; bir kaynak N gündür başarısızsa Error logla.

---

## Backend'de test projesi ve CI test kapısı yok

*Eklendi: 2026-12-29 · Bağlam: backend incelemesi (2026-12-28), yüksek önemli bulgu*

**Sorun.** Depoda `.sln` ve test projesi yok. `build-push.yml` yalnız `docker build` çalıştırır. Para ve adet hesaplayan kodun (emir kuralları, defter, bölünme düzeltmesi, fiyat alarmı) tek bir birim testi yok.

**Neden önemli.** Yuvarlama ya da koşul değişikliği yalnız elle denemeyle fark edilir. `main-prod` dalına giden kod, imaj derlenebiliyorsa ECR'a ve EC2'ye gider; arada test kapısı yok.

**Seçenekler.**

| | Seçenek | Kapsam | İş |
|---|---|---|---|
| **A** | Tek xUnit projesi (`tests/Assay.Tests`), yalnız saf sınıflar | `TradingRules`, `YahooSymbol`, `PriceAlert`, `RiskReturnService.Calculate`, `SplitAdjuster.MarketDay`. Üretim kodu değişmez | Küçük (yaklaşık 1 saat, 18-20 test) |
| **B** | A + CI test kapısı | `build-push.yml` içine `test` işi, `build` işine `needs: test`. `test` dalı için ayrı `test.yml` (yoksa hata prod birleştirmesine kadar görünmez) | Küçük-orta (yaklaşık 2 saat) |
| **C** | B + test için küçük kod düzenlemeleri | `FxController` makas hesabı ayrı fonksiyona çıkar, `YahooGate` sahte işleyiciyle test edilir | Orta (yaklaşık 1 gün) |
| **D** | C + gerçek veritabanıyla entegrasyon testi | Testcontainers (PostgreSQL + Redis): `Ledger.PostAsync`, `OrderService.FillAsync`, outbox/inbox, idempotency | Büyük (3-5 gün) |

**Öneri.** B, iki ayrı commit: önce test projesi, sonra CI işi. C ve D sonra.

**Açık kararlar.**

- Kırmızı test prod yayınını kesin durdursun mu (`PIPELINE-SECURITY.md` kapı politikası hâlâ karar bekliyor).
- CI'da SDK kaynağı: SHA ile sabitlenmiş `actions/setup-dotnet` ya da `docker run mcr.microsoft.com/dotnet/sdk:9.0`.
- Tek test projesi üç web projesine başvurur. Derlemede dosya çakışması çıkarsa servis başına projeye geçilir; bu ilk `dotnet test` sonucuna göre belli olur.
- `main-prod` dal koruması ve `test` işinin zorunlu denetim yapılması repo ayarıdır, koddan yapılamaz.
