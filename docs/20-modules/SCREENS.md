# Ekranlar

Bu dosya ekranların içeriğini ve davranışını tutar. Görsel kurallar `docs/10-standards/DESIGN.md`'dedir.
Durum: **taslak.** Aşağıdaki ham notlar `DESIGN.md`'den olduğu gibi taşındı; `WRITING.md`'ye göre henüz yeniden yazılmadı.

---

## Ham notlar (DESIGN.md §5.6'dan)

- **Özet (Genel Bakış):** masaüstünde kaydırmasız tek ekran. Solda 2×2 kart (lg+, sütun oranı 3:2): net varlık KPI + dağılım çubuğu + 3 kategori (değer, pay, K/Z %; Portföy ile aynı hesap) · Piyasa (BIST 100, USD/TRY, gram altın; mini grafik) · en büyük 5 varlık tablosu · son 5 işlem. xl+ ekranda sağda 360px tam boy pasif "Portföyüne sor" sütunu (yerel model, `VR-02` istisnası); xl altında kartların altına iner. Günlük değişim ve toplam K/Z henüz yok: dashboard API'sinde alan yok.
- **Portföy:** kategori kartları alt alta (md+ üç sütun; ad, adet, pay rozeti, değer + K/Z, temsilci seri, pay çubuğu) + aynı sayfada tüm varlıklar listesi. Karta dokununca `/assets/<kategori>` detayına büyür ([`CategoryCard`](../../web/src/components/CategoryCard.jsx) → [`StoryHero`](../../web/src/components/StoryHero.jsx), View Transitions).
- **Portföy kıyası** (Portföy'ün altında): her alım aynı gün aynı tutarla gram altın, dolar ve BIST 100 alınmış gibi yeniden hesaplanır ([`PortfolioComparer`](../../portfolio-service/Services/PortfolioComparer.cs)). İşlem geçmişi bugünkü adediyle tutmayan varlık hesaba katılmaz ve adı yazılır.
- **Hisse bölünmesi:** portföy açılınca adet ve ortalama maliyet kendiliğinden düzelir ([`SplitAdjuster`](../../portfolio-service/Services/SplitAdjuster.cs)). Geçmişe "Bölünme · 100 → 200" satırı düşer. Emin olunamayan varlık değişmez; listede uyarı ve "Adedim doğru" düğmesi çıkar. Uyarı, düğmeyle ya da Düzenle ile kapanır.
- **Piyasa:** beş sekme — Borsa · Altın & Döviz (`?tab=goldfx`) · Dünya (`?tab=world`) · İzlediklerim (`?tab=watch`) · Karşılaştır (`?tab=compare`); yenileyince aynı sekme; başlıkta BIST 100 ve USD/TRY mini göstergesi (md+).
  - Borsa: nabız kartı (BIST 100 + son 30 gün alan grafiği, yorum + BIST 30 endeksi, yükselen/sabit/düşen çubuğu) → öne çıkanlar ([`Highlights`](../../web/src/components/market/Highlights.jsx): en çok yükselen, düşen ve işlem hacmi, ilk 5; satır hisse detayını açar) → endeks tablosu: başlıkta endeks segmenti **BIST 30 · BIST 100** (`?index=xu100`, yenileyince aynısı), segment sıralama + arama; gün aralığı ve 52H konum çubukları. Yorum, dağılım çubuğu ve öne çıkanlar seçili listeden hesaplanır; nabız kartının BIST 100 değeri ve grafiği değişmez. Üyelik Borsa İstanbul'un resmî bileşen dosyasından gelir (spec `docs/superpowers/specs/2026-11-16-bist30-resmi-liste-design.md`). BIST 30 piyasa özetiyle, BIST 100 yalnız seçilince `/api/market/index-stocks/XU100` ile yüklenir.
  - **lg+:** iki sütun; sağda seçili hissenin sabit paneli ([`StockDetail`](../../web/src/components/market/StockDetail.jsx)): fiyat + dünkü kapanış, aralık sekmeli grafik, dönem getirisi (1 ay / 3 ay / 1 yıl, 1 yıllık seriden), gün içi aralık ve 52H konum **çubuk + düz cümle** ("zirvenin %17 altında, dipten %43 yukarıda"), günlük hacim + seçili endeksteki hacim sırası, "Portföyüme ekle". Bilmeyen birine rakam tek başına bırakılmaz. İlk açılışta en çok yükselen seçili; seçili satır kobalt yıkama + solda 3px kobalt. Daha dar ekranda satır kayan paneli (`AssetDrawer`) açar.
  - Liste · Harita düğmesi: harita aynı listeyi eşit kutularla gösterir, renk günlük değişimdir (±%5'te doyar). Kutu boyu bilgi taşımaz, çünkü piyasa değeri verimiz yok (`VR-01`). Tercih tarayıcıda saklanır.
  - Risk görünümü (yalnız BIST 30): yatay eksen yıllık oynaklık, dikey eksen 1 yıllık getiri. Bir yılı dolmayan hisse gösterilmez.
  - Dünya: altı endeks ve seansların Türkiye saatiyle 24 saatlik şeridi. Seans saati Yahoo'dan gelir; açık/kapalı hükmü tarayıcıda verilir.
  - Karşılaştır: en çok 4 varlık aynı günden 100 ile başlar. Ortak gün, en geç başlayan serinin ilk günüdür. Seçim adrestedir (`?s=BIST:THYAO,:XAU`). ABD hissesi dolar bazındadır. Altında "Neye göre?": BIST 100'ün 5 yılı lira, dolar ve gram altınla.
  - Altın & Döviz: 4 kur kutusu (yöne göre renkli mini alan grafiği) → sarrafiye tablosu + 30 günlük değişim (tüm seriler kendi başlangıcına göre %, tek grafik).
- **Simülatör** (`/simulator`): her ay sonunda aynı tutarda alım yapılsaydı bugünkü değer. BIST hissesi, BIST 100, altın ve döviz. Hesap tarayıcıda yapılır ([`monthly.js`](../../web/src/lib/monthly.js)). Yalnız geçmişi anlatır, tahmin vermez. Altında seçili varlığın aylık getiri tablosu durur.
- **Aylık getiriler:** yıl × ay tablosu, son 10 yıl. Simülatörde ve hisse sayfasında. İçinde bulunulan ay ortalamaya katılmaz.
- **Fiyat alarmı:** hisse sayfası, Piyasa paneli ve İzleme listesinden kurulur; liste İzleme listesindedir. Yön, hedefin o anki fiyata göre yerinden çıkar. Sunucu 5 dakikada bir bakar ([`PriceAlertJob`](../../portfolio-service/Services/PriceAlertJob.cs)); BIST kapalıyken BIST alarmlarına bakmaz. Hedefe ulaşınca bir kez e-posta gider ve alarm kapanır. Gitmeyen e-posta 24 saat denenir. Kullanıcı başına en çok 20 bekleyen alarm.
- **Alım:** tür segmenti → varlık → miktar → tarih (fiyatlı takvim) → birim fiyat → o gün/bugün kutuları → toplam kartı; ana eylem altta sabit. Seçilen tarihten sonra bölünen hissede birim fiyat o günün gerçek fiyatıdır; takvim ve kutular bugünkü hisseye göre gösterir.
- **Durum şeridi** ([`StatusBar`](../../web/src/components/StatusBar.jsx), md+, tüm panel sayfalarının en üstü): solda BIST açık/kapalı + "Fiyatlar 18:10 itibarıyla"; sağda ortam, bölge, veritabanı sağlayıcısı + ping, API gidiş-dönüşü, sürüm. **Hepsi gerçek veri** — seans Yahoo'nun seans sınırlarından tarayıcı saatiyle, sistem bilgisi `/api/system/status`'tan.

## Ham notlar (DESIGN.md §6'dan)

- Seçili endeks içi arama **client-side filtredir**; boş dönerse `/market/search` ile tüm BIST evreni önerilir.
- Piyasa fiyatları Postgres'te tutulmaz (Redis). market-service'in veritabanında yalnız enstrüman listesi (`Instruments`, Twelve Data) ve endeks üyeliği (`IndexConstituents`, Borsa İstanbul) durur.
