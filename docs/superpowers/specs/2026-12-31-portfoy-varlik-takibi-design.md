# Portföy ve Varlık Takibi

Kapsam: Sanal borsa "Portföy" olur, bugünkü Portföy "Varlık takibi" adıyla ayrı sayfaya taşınır, Genel bakış sanal hesabı gösterir.
Amaç: alım yapılan tek yer olsun; sanal para ile elle tutulan kayıt karışmasın.
Durum: onaylandı (2026-12-31).

## Neden

Bugün iki ayrı "al" yolu var ve hangisinin ne yaptığı anlaşılmıyor.

| | Portföy (bugün) | Sanal borsa (bugün) |
|---|---|---|
| İşi | "Şunu aldım" kaydı tutar | Emir verir |
| Para | Düşmez | Cüzdandan düşer |
| Varlık | BIST, ABD, altın, döviz | Yalnız BIST |

## Kararlar

Kullanıcının kararları:

- Bugünkü Portföy başka bir adla başka bir sayfaya taşınır ve ne işe yaradığı ekranda yazar.
- Portföy ve Genel bakış sanal hesabı gösterir.
- Taşınan sayfa bağımsızdır; kendi metrikleri vardır ve sayıları Portföy'e ya da Genel bakış'a girmez.
- Adı "Varlık takibi"dir.
- Portföy'de ileride BIST, ABD hissesi ve altın alınır. Döviz Cüzdan'da kalır.
- Önce sayfalar taşınır, sonra ABD hissesi ve altın eklenir.
- Prod bu işte hesaba katılmaz.

## Değerlendirilen yollar

| Yol | Sonuç |
|---|---|
| Sayfaları taşı, sonra yeni varlıkları ekle | **Seçildi.** Karışıklık hemen biter, her adım ayrı denenir. Bedeli: 2. adıma kadar Portföy yalnız BIST gösterir |
| İkisini birlikte yap | Seçilmedi. Hatanın ekrandan mı emir kodundan mı geldiği zor anlaşılır |
| İki kaydı tek serviste birleştir | Seçilmedi. İki sayfa bağımsız kalacağı için veri taşımanın kazancı yok |

## Menü

```
Genel              Keşfet             Kendi kayıtların
  Genel bakış        Piyasalar          Varlık takibi
  Portföy            İzleme listesi
  Cüzdan             Simülatör
```

- Telefonda alt çubuk aynı kalır: Genel bakış, Portföy, Piyasalar, Menü. Cüzdan ve Varlık takibi "Menü"dedir.
- "Sanal" menü başlığı ve `virtualMoney` koşulu kalkar. Neden: Portföy artık ana ekrandır, gizlenemez.

## Ekranlar

### Portföy (`/portfolio`)

- Bugünkü Sanal borsa ekranının içeriği ve davranışı değişmeden taşınır.
- Alt başlık: "Sanal parayla al ve sat. Gerçek para kullanılmaz."
- Emir, bulunulan sayfada açılan pencereden verilir. Formun yerinde "Hisse bul" kartı durur (ilk denemeden sonra değişti; ayrıntı `SCREENS.md`).

### Genel bakış (`/overview`)

```
Genel bakış                                      [+ Al]
┌ Hesap değeri ───────────┐ ┌ Piyasalar ─────────┐
│ toplam · bugün · K/Z    │ │ değişmez           │
│ nakit | ayrılan | hisse │ │                    │
├ En büyük 5 hisse ───────┤ ├ Son 5 emir ────────┤
└─────────────────────────┘ └────────────────────┘
```

- Bütün sayılar Portföy sayfasıyla aynı hesaptan gelir. Hesap iki sayfanın kullandığı ortak bir hook'a alınır.
- Hesap değeri bugünkü gibi yalnız TL'yi sayar: kullanılabilir TL + emirler için ayrılan TL + hisseler. Cüzdandaki dolar 2. adımda eklenir.
- Hisselerden birinin fiyatı alınamazsa toplam yazılmaz, `—` yazar.
- Cüzdan ve hisse boşsa kartta "Başlamak için cüzdana para yükle" bağlantısı görünür.
- Alt başlık hesabın sanal olduğunu söyler: "Sanal hesabın ve piyasalar".

### Varlık takibi (`/tracking`)

- Bugünkü Portföy ekranının tamamı taşınır: toplam, kategori kartları, liste, kıyas, kategori sayfaları (`/tracking/gold`) ve alım formu (`/tracking/buy`).
- Alt başlık ne işe yaradığını söyler: "Başka yerde aldıklarını buraya yaz. Cüzdanından para düşmez."
- "Son işlemler" kartı Genel bakış'tan buraya taşınır. Neden: bu işlemler başka hiçbir ekranda görünmez.
- Düğmeler "Alım ekle" ve "Satış ekle" olur. "Al" ve "Sat" yalnız Portföy'de kullanılır.
- "Portföy kıyası" adı "Varlık kıyası" olur. Metinlerdeki "portföyün" sözü "kayıtların" olur.
- Mevcut kayıtlar değişmez ve silinmez.

### "Al" düğmesi

| Yer | Düğme | Gittiği yer |
|---|---|---|
| Genel bakış | "Al" | Portföy |
| Piyasalar'daki BIST hissesi, BIST hisse sayfası | "Al" | Emir penceresi, aynı sayfada |
| ABD hissesinin sayfası, altın ve döviz | "Varlık takibine ekle" | Varlık takibi formu |

- ABD hissesi ve altındaki düğme 2. adımda "Al" olur. Dövizde kalır.
- Hisse sayfasındaki "elindeki" kutusu Portföy'deki sanal hisseyi gösterir. ABD hissesinde kutu görünmez.

### Eski adresler

| Eski | Yeni |
|---|---|
| `/trading` | `/portfolio` |
| `/assets`, `/assets/buy`, `/assets/:category` | `/tracking`, `/tracking/buy`, `/tracking/:category` (sorgu parametreleri korunur) |
| `/portfolios`, `/portfolios/:id` | `/portfolio` |
| `/transactions` | `/tracking` |

## Kodda değişen

| Yer | Değişiklik |
|---|---|
| `web` | `Trading.jsx` → `Portfolio.jsx`, `Assets.jsx` → `Tracking.jsx`; rotalar, menü, bağlantılar, Türkçe ve İngilizce metinler |
| `web` `Overview.jsx` | Veri kaynağı sanal hesap olur |
| `portfolio-service` `GET /api/dashboard` | Tek kullanan Genel bakış'tı; uç, `GetDashboardAsync`, `DashboardDto` ve `useDashboard` silinir. `/api/dashboard/compare` kalır |
| `portfolio-service` `SystemController` | `virtualMoney` alanı ve `Features__VirtualMoney` ayarı silinir |
| `ScreenNumbers.cs` | Ekran adları `portfolio` ve `tracking` olur. `overview` sanal hesabın sayılarını okur |
| `concepts.json` | `screens` alanları yeni adlara geçer. "Net varlık", "Dağılım" ve kayıttaki kâr/zarar yalnız `tracking`'dedir. Hesap değeri kavramları `overview`'a da eklenir. "Sanal borsa" kaydı "Portföy" olur, "Varlık takibi" kaydı eklenir |
| `atlas/content` | Ekran, akış ve veri sayfaları yeni adlara geçer |

Değişmeyenler: veritabanı tabloları, `/api/assets` ve `/api/trading` adresleri, `trading-service`, `payment-service`, emir kuralları. API adları iç addır, ekranda görünmez.

## Belgeler

- `SCREENS.md`, `PAYMENT-MODULE.md`, `GOLD-MODULE.md`, `DESIGN.md`, `DATA-FETCHING.md`, `BACKLOG.md` ve `PLATFORM-ROADMAP.md` bu tasarıma göre yazıldı. Kod ile aynı değişikliktedir.
- `UI-REVIEW.md` silindi: 28 bulgunun hepsi uygulanmıştı, metni eski ekranları anlatıyordu.
- Atlas kodla birlikte güncellenir. Neden: içindeki kod parçaları ve dosya yolları bugünkü koda bağlıdır.
- `docs/60-design/` mockup'ları ve eski spec'ler değişmez; tarihsel kayıttır.

## Kapsam dışı: 2. adım

ABD hissesi ve altın ayrı bir tasarımla gelir. O tasarımın çözeceği konular:

- **Para birimi:** ABD hissesi dolar bakiyesinden ödenir. Emir kodu bugün yalnız `TRY` bilir.
- **Seans:** ABD borsasının saatleri ve yaz saati farkı. Altının hangi saatlerde alınacağı.
- **Ayrılan para:** bugünkü kural BIST'in günlük %10 sınırına dayanır. ABD hissesinde ve altında bu sınır yoktur.
- **Miktar:** altın küsuratlı gramla alınır. Emir adedi bugün tam sayıdır.
- **Hesap değeri:** dolar bakiyesi ve dolarla alınan hisse TL'ye çevrilip toplama girer.

## Deneme

Denemeyi kullanıcı yapar.

| Adım | Beklenen |
|---|---|
| Menüye bak (masaüstü ve telefon) | "Sanal borsa" yok; Portföy, Cüzdan ve Varlık takibi var |
| Genel bakış ile Portföy'ü karşılaştır | Hesap değeri, bugünkü değişim ve kâr/zarar aynı |
| Piyasalar'da bir BIST hissesinde "Al" | Aynı sayfada emir penceresi açılır |
| ABD hissesinin sayfasında düğmeye bas | Varlık takibi formu açılır, hisse seçili |
| Varlık takibi'ni aç | Eski kayıtların hepsi, kıyas ve son işlemler duruyor |
| Varlık takibi'nde alım ekle | Cüzdan, Portföy ve Genel bakış değişmez |
| `/trading` ve `/assets/gold` adreslerini aç | `/portfolio` ve `/tracking/gold` açılır |
| "Ekrana sor": "Hesap değerim ne kadar?" | Portföy'deki sayı yazar |
