# Ön Yüz İnceleme Raporu

Kapsam: panelin ana sayfaları, varlık düzenleme ve silme pencereleri, landing'in ilk ekranı. Kaynak: canlı uygulama ve `web/src` kodu.
Bakılan koşullar: 1440px (açık tema; beş sayfada koyu tema da), 375px (açık tema), 360px (taşma ve dokunma alanı ölçümü).
Amaç: profesyonel görünümü bozan tutarsızlıkları önem sırasıyla listelemek. Kural kimlikleri (`BL-01` gibi) [`DESIGN.md`](../10-standards/DESIGN.md)'dedir.

Canlı bakılmadı: İngilizce arayüz, 768px tablet, telefonda koyu tema, landing'in alt bölümleri, kayıt ve şifre sıfırlama, `/settings`, fiyat takvimi, ısı ve risk haritası, dolu emir formu, ekran okuyucu.

**Durum: 28 bulgu uygulandı.** Aşağıdaki metin düzeltmeden önceki hâli anlatır; satır numaraları eskidir. Kalıcı kurallar `DESIGN.md` §12 ve §13'tedir.

| Karar | Sonuç |
|-------|-------|
| Para simgesi | önde (`₺139,70`) |
| Portföyde ana değer | TL; dolar karşılığı altında küçük |
| Üst şeritteki teknik bilgi | Ayarlar · Sistem kartına taşındı |
| "Alımı kaydet" | değişmedi: formun gönder düğmesi. Alımı başlatan düğmeler "Alım ekle" oldu |
| Kullanılmayan kod | silindi (bileşenler, `Analytics`, 4 npm paketi, çeviri anahtarları) |

---

## Genel sonuç

Temel sağlam. Renk ve yazı boyutu token'dan geliyor, token dışı gölge yok, 360px'te hiçbir sayfa yatay taşmıyor.

Sorun ortak parçaların eksik olmasında. Aynı rozet, tablo, sembol kutusu ve sayı biçimi her dosyada yeniden yazılmış.
Her kopya biraz farklı. Sayfalar tek tek düzgün duruyor, yan yana gelince farklı elden çıkmış görünüyor.

| Önem | Anlam | Adet |
|------|-------|------|
| P1 | Kullanıcı rakamı yanlış anlar veya güveni sarsılır | 8 |
| P2 | Göze çarpan tutarsızlık | 13 |
| P3 | İnce ayar | 7 |

---

## P1 — Güveni etkileyenler

### `P1-1` Aynı yüzde iki farklı biçimde yazılıyor

| Yer | Görünen |
|-----|---------|
| Genel Bakış, Hisse | `+27.99%` |
| Portföy, Hisse | `+%27,99` |
| Landing | `+12,72%` |
| Portföy tablosu | `(+29.15%)` |

Aynı sayfada tutar `₺139,70`, grafik ekseni `139.70` yazıyor.
Neden: `pct` ([`marketFormat.js:5`](../../web/src/components/market/marketFormat.js)), `formatPct` ([`format.js:14`](../../web/src/lib/format.js)), `formatPercent` ([`HoldingsList.jsx:15`](../../web/src/components/HoldingsList.jsx)) ve `pctText` ([`Landing.jsx:116`](../../web/src/pages/Landing.jsx)) ayrı yazılmış.
Öneri: tek `formatPct`. Türkçe biçim `+%27,99`. Grafik eksenine de aynı biçimi ver.

### `P1-2` Para simgesi bazen önde, bazen arkada

`₺50.989,70` (Cüzdan) ve `139,70 ₺` (varlık sayfası). Cüzdan'da ikisi aynı kartta: `₺1.000` düğmesinin altında `10 ₺ – 100.000 ₺`.
Portföy'de toplam `₺8.746`, aynı sayfadaki karşılaştırma kartında `8.746 ₺`.
Neden: bir grup `Intl` para biçimini, diğer grup `num() + ₺` birleştirmesini kullanıyor.
Öneri: tek `formatMoney`. Simge yeri tek karar olsun.

### `P1-3` Portföy tablosunda satırlar toplamı vermiyor

Satırlar `$164.14` ve `₺279,40`. Toplam `₺8.746,26`.
Aynı "Güncel Değer" etiketi tabloda `$164.14`, varlık çekmecesinde `₺8.466,86` gösteriyor.
Neden: satır varlığın kendi para biriminde, toplam TL'de ([`HoldingsList.jsx:227`](../../web/src/components/HoldingsList.jsx), `:259`).
Öneri: değer sütununu TL yaz. Dolar tutarını altına küçük satır olarak koy.

### `P1-4` Aynı panelde iki farklı "1 ay" getirisi

| Hisse | Üstteki rozet, "1 ay" | Dönem getirisi, "1 ay" |
|-------|------------------------|-------------------------|
| ISCTR | `+15.06%` | `+15.16%` |
| GARAN | `+1.31%` | `+1.16%` |

Neden: rozet dönemden önceki kapanışı ([`rangeChange.js`](../../web/src/components/market/rangeChange.js)), alttaki blok 30 gün önceki kapanışı ([`StockStats.jsx`](../../web/src/components/market/StockStats.jsx)) taban alıyor.
Öneri: iki yerde tek taban kullan.

### `P1-5` Mini grafik rengi çizginin yönüyle çelişiyor

Altın & Döviz'de EUR/TRY çizgisi iniyor ve 30 günde `-0.82%`. Çizgi yeşil, çünkü renk bugünün `+0.39%` değişiminden geliyor.
Genel Bakış'ta BIST 100 için aynı durum tersine işliyor.
Mini grafikler sayfaya göre üç ayrı renk kuralı kullanıyor: yön (Altın & Döviz, Genel Bakış), endeks rengi (Dünya), kategori rengi (Portföy, Piyasalar).
Öneri: hepsinde kategori rengi (`RN-13`). Yönü yalnız rozet söylesin. Yer: [`GoldFxPanel.jsx:104`](../../web/src/components/market/GoldFxPanel.jsx), [`Overview.jsx:134`](../../web/src/pages/Overview.jsx).

### `P1-6` Telefonda İzleme listesinde iki yüzde etiketsiz

ASELS satırında `-0.27%` ve altında `+9.71%` var. Hangisinin bugün, hangisinin "eklendiğinden beri" olduğu yazmıyor.
Yer: [`WatchlistPanel.jsx:85`](../../web/src/components/market/WatchlistPanel.jsx), `:89`.
Öneri: ikinciye kısa etiket ekle ("eklendi +%9,71") veya telefonda yalnız bugünü göster.

### `P1-7` Geliştirici bilgisi son kullanıcıya görünüyor

Her sayfanın üst şeridinde `Ortam local · Neon Postgres 187 ms · API 1601 ms · Sürüm dev` yazıyor.
Yatırım takip eden kişi için anlamı yok. Yavaş süreyi de öne çıkarıyor.
"BIST kapalı" noktası zarar renginde (`bg-down`). Borsanın kapalı olması zarar değildir (`IL-04`).
Yer: [`StatusBar.jsx`](../../web/src/components/StatusBar.jsx).
Öneri: solda seans bilgisi kalsın. Sağ tarafı kaldır veya Ayarlar'a taşı. Kapalı noktası `muted-foreground` olsun.

### `P1-8` Silme ve kaydetme düğmelerinin renkleri ters

| Pencere | Şimdi | Olması gereken |
|---------|-------|----------------|
| Varlığı sil ([`HoldingsList.jsx:291`](../../web/src/components/HoldingsList.jsx)) | zarar rengi `bg-down` | `bg-destructive` (`BL-01`, `RN-07`) |
| Sıra dışı fiyatı onayla ([`AddAsset.jsx:460`](../../web/src/pages/AddAsset.jsx)) | silme rengi `bg-destructive` | birincil düğme; bu bir kayıt işlemi |

Silme penceresinin başlığı yalnız "Sil". Hangi varlığın silineceği yazmıyor.
Alt başlık "Portföy Kaydı" kodda sabit; İngilizce arayüzde de Türkçe çıkar (`:285`).

---

## P2 — Göze çarpan tutarsızlıklar

### Boşluk ve hizalama

- `P2-1` **Kart iç boşluğu 16px ve 20px karışık.** Genel Bakış'ta "NET VARLIK" ile altındaki "Varlıklar" başlığı 4px kayık. KPI kartları `md:p-5`, `Section` ise `px-4` kullanıyor. Alım özeti `p-5`, kur kutuları `px-3.5`. Öneri: tüm kartlarda 16px.
- `P2-2` **Sayfa genişliği kaydırma çubuğuna göre değişiyor.** Kısa sayfada sağ kenar 1408px, uzun sayfada 1398px. Sayfa değişince içerik 10px oynuyor. Öneri: `<main>`'e `scrollbar-gutter: stable`.
- `P2-3` **Piyasalar'ın sağ paneli hizada değil.** Panel 1377px'te bitiyor, aynı yükseklikteki diğer sayfaların içeriği 1398px'te. Panelin kendi kaydırma çubuğu yer kaplıyor ([`Market.jsx:120`](../../web/src/pages/Market.jsx)).
- `P2-4` **BIST tablosu 1440px ekranda sığmıyor.** Tablo 754px, kutusu 746px. Son sütun kenara yapışıyor. Üstündeki araç çubuğu da iki satıra bölünüyor. Öneri: iki 52 hafta sütununu birleştir veya kaldır; panelde zaten var.
- `P2-5` **Sütun ve blok aralıkları sayfaya göre değişiyor.** Sütun arası: Piyasalar 24px, Varlık Al 32px, diğerleri 16px. Blok arası: Portföy 24px, diğerleri 16px. Kart ızgarası: 12px ve 16px. Öneri: hepsi 16px.
- `P2-6` **Etiket ile alan arası 8px ve 6px.** Cüzdan, Simülatör ve pencereler `mb-2`; Varlık Al ve giriş formları 6px. Öneri: 8px.
- `P2-7` **Varlık Al başlığı 7px aşağıda.** Geri okunun yüksekliği başlığı itiyor; ok ile yazı da aynı hizada değil. Neden: [`Page.jsx:11`](../../web/src/components/Page.jsx) `items-end`.

### Aynı iş, farklı görünüm

- `P2-8` **Değişim rozetinin 5 ayrı ölçüsü var.** Örnek: aynı "1 ay" rozeti Piyasalar panelinde büyük ve 12px köşeli, varlık sayfasında küçük ve 6px köşeli. `rounded-lg` kullanan üç yer `§5`'e aykırı: [`StockPanel.jsx:104`](../../web/src/components/market/StockPanel.jsx), [`StockDetail.jsx:63`](../../web/src/components/market/StockDetail.jsx), [`AssetDrawer.jsx:135`](../../web/src/components/AssetDrawer.jsx). Öneri: tek `DeltaChip`, iki boy.
- `P2-9` **Sembol kutusunun 4 boyu var.** 28, 32, 36 ve 40px. 14 yerde elle yazılmış. Öneri: tek `SymbolBadge`; tabloda 32px, listede 40px.
- `P2-10` **Tablolar 5 ayrı kalıpta.** Başlık yazısı kimi yerde normal, kimi yerde yarı kalın. Zemin kimi yerde gri, kimi yerde yok. Portföy tablosunun yazısı kart başlığından 8px içeride. Öneri: ortak `th`/`td` sınıfları.
- `P2-11` **Segment bileşeni var, 6 yerde kopyası yazılmış.** Yükseklik 26, 32 ve 40px. Kopyalar: `StockPanel` (2), `PriceChart` (2), `ThemeSwitch`, `Account`. Ayarlar'da tema ve dil seçicisi üst üste, farklı yükseklikte duruyor.
- `P2-12` **Aynı şeyin birden çok adı var.**

| Anlam | Kullanılan adlar | Öneri |
|-------|------------------|-------|
| Elde tutulan miktar | Miktar, Adet | Hissede "Adet", diğerlerinde "Miktar" |
| Kazanç veya kayıp | K/Z, Kâr/Zarar, Kazanç / Kayıp | "Kâr/Zarar" |
| Takip listesi | İzleme listesi, İzlediklerim | "İzleme listesi" |
| Piyasa sayfası | Piyasa, Piyasalar, Borsa | "Piyasalar" |
| Portföye kayıt | Al, Varlık Al, Portföyüme ekle, Alımı kaydet | "Alım ekle" |

"Al" düğmesi Portföy'de kayıt tutuyor, Sanal borsa'da emir veriyor. İki ayrı iş aynı kelimeyi taşıyor.
Büyük harf kuralı da karışık: "Tüm Varlıklar" ve "Varlık Al", ama "İzleme listesi" ve "Toplam varlık".

- `P2-13` **Miktar ve tarih biçimi sayfaya göre değişiyor.** ANT adedi `1,0451`, `1.04514803` ve `1,045` olarak üç biçimde yazılı. Tarihler: `25/12`, `29.11.2026`, `28 Aralık 2026`, `25 Ara`.

---

## P3 — İnce ayar

- `P3-1` **Form alanlarının kenarı çok silik.** `border` rengi beyaz üstünde 1.16:1, koyu temada 1.31:1. WCAG (web erişilebilirlik standardı) alan sınırı için 3:1 ister. Kartta sorun değil, alanda sorun. Öneri: alanlara ayrı, daha koyu kenar token'ı.
- `P3-2` **Telefonda dokunma alanı 44px altında** (`MB-05`): grafik aralığı 26px, grafik türü 24px, Piyasalar sekmeleri 30px, sıralama 32px, başlıktaki "Al" 36px, kart bağlantıları 17px. Grafik düğmeleri [`BACKLOG.md`](BACKLOG.md)'de zaten kayıtlı.
- `P3-3` **Telefonda beş sayfada alt çubukta seçili sekme yok.** Cüzdan, Sanal borsa, Simülatör, İzleme listesi ve Ayarlar. Öneri: bu sayfalarda "Menü" seçili görünsün.
- `P3-4` **Simülatör telefonda sıkışıyor.** "Karşılaştır" düğmesi üstündeki büyük rakama değiyor. Neden: [`Simulator.jsx:189`](../../web/src/pages/Simulator.jsx) `-my-2`.
- `P3-5` **Kategori sayfası aynı bilgiyi tekrarlıyor.** "Hisse" üç kez, `₺8.746` üç kez yazıyor. Geri bağlantısı kartın içinde; diğer sayfalarda başlıkta.
- `P3-6` **Grafikte hacim etiketi ham sayı.** `740662577.00` yazıyor ve fiyat etiketini örtüyor. Öneri: [`PriceChart.jsx`](../../web/src/components/PriceChart.jsx) hacim serisinde `lastValueVisible: false`.
- `P3-7` **Ortak pencere eksik.** [`modal.jsx`](../../web/src/components/ui/modal.jsx) içinde `role="dialog"`, odak taşıma ve arka sayfayı kilitleme yok (`MB-08`). `AssetDrawer` ve `PriceCalendar` bunları yapıyor.

---

## Önerilen sıra

Her adım ayrı commit olur. İlk iki adım en çok farkı yaratır.

| Adım | İş | Kapattığı bulgular |
|------|----|--------------------|
| 1 | Tek sayı biçimi: `lib/format.js` | `P1-1`, `P1-2`, `P2-13` |
| 2 | Yanıltan rakam ve renkler | `P1-3`, `P1-4`, `P1-5`, `P1-6`, `P1-8` |
| 3 | Boşluk ve hizalama | `P2-1` – `P2-7` |
| 4 | Ortak parçalar: `DeltaChip`, `SymbolBadge`, `Segment`, tablo sınıfları | `P2-8` – `P2-11` |
| 5 | Sözlük ve üst şerit | `P1-7`, `P2-12` |
| 6 | Mobil ve erişilebilirlik | P3 |

Sonunda `DESIGN.md`'ye kural eklenir: kart boşluğu, sütun aralığı, sayı biçimi, rozet boyları, tablo kalıbı. Kural olmazsa kopyalar geri gelir.
