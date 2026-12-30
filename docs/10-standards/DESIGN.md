# Tasarım Sistemi — "Warm Editorial"

Bu standart web arayüzünün görsel kurallarını tutar: landing, auth ve panel. Açık tema Warm Editorial, koyu tema Obsidian Pulse adını taşır.
Ekranların içeriği ve davranışı burada değil, [`SCREENS.md`](../20-modules/SCREENS.md)'dedir. Yazım kuralları [`WRITING.md`](WRITING.md)'dedir.
Değerlerin kaynağı [`web/src/index.css`](../../web/src/index.css)'tir. Doküman ile kod çelişirse kod doğrudur (`YZ-14`).

---

## İndeks

Bir değişikliği denetlerken tüm dosyayı okuma. Diff'teki işarete göre yalnız ilgili bölümü oku.

| Önek | Konu | Bölüm | Tetikleyen (diff'te görünürse) |
|------|------|-------|--------------------------------|
| `IL` | İlke | §1 | yeni renk ailesi, yeni font |
| `RN` | Renk | §2 | `bg-*`, `text-<renk>`, `border-<renk>`, hex, `hsl(`, grafik rengi |
| `TM` | Tema | §3 | `dark:`, `useTheme`, `localStorage.theme`, sayfa kökü zemini |
| `TP` | Tipografi | §4 | `text-<boyut>`, `font-*`, `tracking-*`, `.label`, `.tabular` |
| `KS` | Köşe | §5 | `rounded-*` |
| `GL` | Gölge | §6 | `shadow-*` |
| `AK` | Aksan (kobalt) | §7 | `primary` |
| `BL` | Bileşen | §8 | `components/ui/*`, `Page`, `Modal`, `Section`, `<input`, `<button`, `<img`, `window.confirm`, `toast`, `alert(` |
| `HR` | Hareket | §9 | `transition`, `animate-`, `@keyframes`, `viewTransition` |
| `MB` | Mobil | §10 | `md:`, `fixed`, `createPortal`, `h-*`, `min-h-*`, `px-*` |
| `VR` | Veri dürüstlüğü | §11 | yeni veri alanı, grafik, demo veya canlandırma |
| `SB` | Sayı, tarih ve ad biçimi | §12 | `Intl.`, `toFixed`, `toLocale*`, `₺`, `%`, `lib/format`, `lib/date`, `LanguageContext` |
| `DZ` | Düzen ve boşluk | §13 | `p-*`, `gap-*`, `space-y-*`, `grid-cols-*`, `max-w-*` |

"Açık konular" bölümünü her denetimde oku. Oradaki konular ihlal sayılmaz.

## Terimler

| Terim | Anlam |
|-------|-------|
| token | `index.css`'te tanımlı CSS değişkeni. Tailwind'de `--color-*`, `--text-*`, `--radius-*`, `--shadow-*` olarak bağlıdır. |
| hairline | 1px `border-border` kenar. |
| yıkama | Rengin `%10` opak arka planı + aynı renkte metin. Ör. `bg-primary/10 text-primary`. |
| segment | Oluk içinde tek seçimli dilimler. Ör. tür seçici, grafik aralığı. |
| hap | `rounded-full` tek seçimli düğme. Ör. döviz, para birimi. |
| sheet | Mobilde alttan açılan katman. |
| açılır katman | Modal, sheet, açılır menü, takvim. |
| bant | Sayfa genişliğinde dolu renkli blok. |
| ışıma | Bulanıklığı olan renkli `box-shadow` veya `text-shadow`. Ör. `0 0 20px -4px` kobalt. |
| meta satırı | [`Page`](../../web/src/components/Page.jsx)'in `meta` alanı: başlığın altındaki satır. |

---

## §1 İlke

- `IL-01` Tek aksan rengi kullan: `primary` (kobalt). Başka marka rengi ekleme.
- `IL-02` Tek font ailesi kullan: Plus Jakarta Sans. Hiyerarşiyi boyut ve ağırlıkla kur.
- `IL-03` Katmanları zemin tonu ve hairline ile ayır. Gölgeyi yalnız §6 token'larıyla ekle.
- `IL-04` Kâr/zarar, kategori, uyarı ve marka renklerini birbirinin yerine kullanma.
- `IL-05` Zararı alarm renkleriyle gösterme. Neon yeşil ve neon kırmızı kullanma.
- `IL-06` Zemine dekoratif ızgara veya çizgi deseni koyma. Yüzeyi düz tut. İstisna: giriş görseli ([`AuthVisualScene`](../../web/src/components/AuthVisualScene.jsx), `RN-11`).

---

## §2 Renk

- `RN-01` Bileşende yalnız token sınıfı kullan. Hex, `gray-*`, `text-white` yazma.
- `RN-02` Sınıf alamayan yerde (SVG, grafik) `hsl(var(--token))` kullan.
- `RN-03` Dolu renkli zemin üstündeki metinde `text-card` veya `*-foreground` kullan.
- `RN-04` Modal ve sheet arkasındaki perdede `bg-veil` kullan (istisna: `HR-05`). `bg-foreground/50` yazma. Neden: koyu temada `foreground` açık renktir.

### Yüzey ve mürekkep

| Token | Açık | Koyu | Rol |
|-------|------|------|-----|
| `background` | `#FBFBFC` | `#090D16` | zemin |
| `card` | `#FFFFFF` | `#0D1322`, opaklık `0.72` (`--card-alpha`) | kart, alan |
| `popover` | `#FFFFFF` | `#162138` | açılır katman, detay paneli |
| `secondary` / `muted` / `accent` | `#F1F4F8` | `#1A2236` | segment oluğu, hover, ikincil yüzey |
| `border` | `#ECEEF2` | `#232B3D` | hairline |
| `input` | `#CBD5E1` | `#2E3850` | kart hover kenarı, sheet tutamağı |
| `field` | `#7E8EA5` | `#5E6E8D` | form alanı kenarı (hairline alanda 1.2:1 kalır, WCAG 3:1 ister) |
| `foreground` | `#0F172A` | `#E2E8F0` | birincil metin |
| `muted-foreground` | `#475569` | `#94A3B8` | ikincil metin, etiket |
| `veil` | slate `%40` | siyah `%40` | perde |

### Marka

| Token | Açık | Koyu | Rol |
|-------|------|------|-----|
| `primary`, `ring` | `#1D4ED8` | `#3B82F6` | tek aksan (§7) |
| `primary-foreground` | `#FFFFFF` | `#090D16` | aksan üstündeki metin (koyuda beyaz `#3B82F6` üstünde 3.6:1 kalır, WCAG AA 4.5:1 ister) |

### Semantik

| Token | Açık | Koyu | Rol |
|-------|------|------|-----|
| `up` | `#047857` | `#10B981` | kâr (açıkta `#059669` beyaz zeminde 3.9:1 kalır, WCAG AA 4.5:1 ister) |
| `down` | `#C2410C` | `#F43F5E` | zarar |
| `warn` | `#A16207` | `#FBBF24` | yumuşak uyarı, açıklama |
| `destructive` | `#C53030` | `#F43F5E` | silme, sert uyarı |
| `destructive-foreground` | `#FFFFFF` | `#090D16` | dolu silme butonu metni (koyuda beyaz `#F43F5E` üstünde 3.7:1 kalır) |

- `RN-05` Kâr/zarar metninde, rozetinde, çubuğunda ve yön gösteren grafik serisinde (mum) yalnız `up` / `down` kullan. Alan serisi için bkz. `RN-13`.
- `RN-06` Delta rozetinde `.chip-up`, `.chip-down`, `.chip-neutral` kullan. `bg-up/10 text-up` yazma.
- `RN-07` Silme ve sert uyarıda `destructive` kullan. Kâr/zararda kullanma.

### Kategori

Erişim: [`lib/assetColors.js`](../../web/src/lib/assetColors.js) → `catOf(type)` → `text` (monogram harfi ve ikon), `tint`, `dot`, `color` (grafik). Altın'da `text` `cat-gold-ink` kullanır; dolgu, nokta ve grafik `cat-gold` kullanır.

| Token | Açık | Koyu | Kategori |
|-------|------|------|----------|
| `cat-stock` | `#1D4ED8` | `#60A5FA` | Hisse |
| `cat-gold` | `#B58A3A` | `#E3B341` | Altın |
| `cat-gold-ink` | `#765A24` | `#E3B341` | Altın monogram harfi ve ikonu (`catOf().text`). Neden: açıkta `cat-gold` kendi tonunda 2.6:1 kalır. |
| `cat-fx` | `#565E74` | `#94A3B8` | Döviz |
| `cat-cash` | `#7C5CC4` | `#A78BFA` | Nakit |
| `cat-index` | `#AD5233` | `#FB923C` | Endeks |
| `cat-other` | `#94A3B8` | `#64748B` | Diğer |

- `RN-08` Kategori rengini yalnız varlık türünü ayırmak için kullan. Artı/eksi anlamı verme.
- `RN-09` `up` / `down` ile kategori gösterme.

### Grafik

- `RN-10` Fiyat grafiğinde mum gövdesini `0.85` opaklıkla çiz. Fitil ve kenar tam renk. Hacim çubuğunu `muted-foreground` ile `0.25` opaklıkla çiz. Neden: hacim yön bildirmez, fiyat serisiyle yarışmamalı. Bkz. [`PriceChart`](../../web/src/components/PriceChart.jsx).
- `RN-11` Giriş görselindeki ([`AuthVisualScene`](../../web/src/components/AuthVisualScene.jsx)) mumlar veri değildir. Açık temada yükselen `primary`, düşen `input` ile çiz. Koyu temada `up` / `down` kullan.
- `RN-12` Giriş görselinin önüne kart veya katman koyma.
- `RN-13` Fiyat grafiğinde ve mini grafikte alan serisini varlığın kategori rengiyle çiz (`RN-08`). BIST 100 ve diğer endeksler `cat-index` alır. İstisna: Hisse kategori kartı ve sayfası kendi kategori rengini kullanır. Çizgi tam renk, dolgu `0.22` opaklık. Neden: alan serisi yön bildirmez, varlık türünü gösterir.

---

## §3 Tema

- `TM-01` Tema tercihi iki değer alır: `light`, `dark`. Varsayılan `light`. Sistem tercihine bakılmaz.
- `TM-02` [`ThemeProvider`](../../web/src/contexts/ThemeProvider.jsx) `<html>`'e `.dark` sınıfını koyar. Tercihi `localStorage.theme`'de tutar.
- `TM-03` Tema seçici olarak yalnız [`ThemeSwitch`](../../web/src/components/ThemeSwitch.jsx) kullan.
- `TM-04` Renk token'dan geliyorsa `dark:` varyantı yazma.
- `TM-05` Token'ı JS'te okuyan bileşende `useTheme().dark`'ı bağımlılık yap. Neden: tema değişince yeniden çizilir.
- `TM-06` Sayfa köklerinde (`Layout`, auth, landing) zemin rengi verme. Neden: koyu temadaki zemin ışığını `body` verir.
- `TM-07` Açılır katmanda `bg-popover` kullan. `bg-card` kullanma. Neden: koyu temada `card` yarı saydamdır.

Koyu tema `body` zemini: sağ üstte `#3B82F6` `%12`, sol altta `#10B981` `%8` radyal ışık. `index.css`'tedir; bileşen yazmaz.

---

## §4 Tipografi

| Sınıf | Font | Kullanım |
|-------|------|----------|
| `font-sans` (varsayılan) | Plus Jakarta Sans Variable | tüm metin ve rakam |
| `font-code` | IBM Plex Mono 400 | yalnız gerçek kod (`pre`, dosya adı) |

- `TP-01` Fontları self-host kullan (`@fontsource`). CDN ekleme.
- `TP-02` Etiket, rakam ve cümlede `font-code` kullanma.
- `TP-03` Her sayısal değere `.tabular` ekle.
- `TP-04` Yalnız aşağıdaki ölçek sınıflarını kullan. `text-xs`, `text-lg`, `text-[13px]` yazma.
- `TP-05` `tracking-tight` ekleme. Neden: negatif tracking ölçek token'ında tanımlıdır.
- `TP-06` Ölçeğe basamak eklersen [`lib/utils.js`](../../web/src/lib/utils.js) içindeki `extendTailwindMerge` listesine de ekle.

| Sınıf | px | Ağırlık | Kullanım |
|-------|----|---------|----------|
| `text-micro` | 12 | 400, 500, 600, 700 | çip, rozet, mikro metin |
| `text-ui` | 13 | 400, 500, 600, 700 | varsayılan: UI, tablo hücresi, buton |
| `text-body` | 15 | 400, 500, 600, 700 | gövde, form alanı, liste satırı adı |
| `text-figure` | 18 | 600, 700 | kart değeri, modal başlığı |
| `text-head` | 24 | 700 | bölüm başlığı, mobil sayfa başlığı, varlık sembolü |
| `text-title` | 32 | 700 | md+ sayfa başlığı, ana KPI |
| `text-display` | 44 | 700 | yalnız landing bölüm başlığı |
| `text-hero` | 60 | 700 | yalnız landing h1 |

- `TP-07` KPI etiketi, form etiketi ve tablo başlığında `.label` kullan. `text-[11px] uppercase tracking-*` yazma.
- `TP-08` Sembolün altındaki şirket adını `text-foreground` yaz. Gri yazma.
- `TP-09` Ölçek dışı yalnız iki istisna var:

| Yer | Değer | Neden |
|-----|-------|-------|
| Mobil auth alanı ([`authStyles`](../../web/src/lib/authStyles.js)) | `text-[16px] md:text-body` | iOS Safari 16px altı alanda sayfayı yakınlaştırır. |
| Fiyatlı takvim hücresi ([`PriceCalendar`](../../web/src/components/PriceCalendar.jsx)) | 9.5px | 7 sütunlu ızgaraya sığar. |

- `TP-10` Başlığın üstüne ayrı satırda küçük etiket (eyebrow) koyma. Bölüm başlıklarını numaralama ("01 — …"). Bağlam bilgisi gerekiyorsa başlığın altına, meta satırına yaz. Neden: başlık bölümü kendi başına tanıtır.

---

## §5 Köşe

| Öğe | Sınıf | px |
|-----|-------|----|
| delta rozeti, küçük etiket | `rounded-sm` | 6 |
| checkbox, takvim günü | `rounded-md` | 8 |
| buton, form alanı, segment oluğu | `rounded-[10px]` | 10 |
| segment dilimi, ikon kutusu, küçük buton (`size="sm"`) | `rounded-lg` | 12 |
| kart, panel, liste kutusu | `rounded-xl` | 12 |
| masaüstü modal, büyük bant | `rounded-2xl` | 16 |
| sheet üst köşeleri | `rounded-t-sheet` | 20 |
| hap, filtre çipi | `rounded-full` | — |

- `KS-01` Köşeyi yukarıdaki tablodan seç. Başka değer yazma.

---

## §6 Gölge

| Sınıf | Kullanım |
|-------|----------|
| `shadow-card` | kart, aktif segment dilimi |
| `shadow-sheet` | sheet |
| `shadow-float` | açılır menü, masaüstü modal, dolu bant |

- `GL-01` Yalnız yukarıdaki üç sınıfı kullan. `shadow`, `shadow-lg` yazma.
- `GL-02` Koyu temada ayrımı `border` ve yarı saydam yüzeyle kur. Neden: koyu temada gölge görünmez.
- `GL-03` Işıma kullanma. Dolu kobalt butona ışıma ekleme. 1px `inset` renkli halka ışıma sayılmaz (ör. `.dark .chip-up`).

---

## §7 Aksan (kobalt)

- `AK-01` `primary`'yi yalnız şuralarda kullan: birincil buton dolgusu, aktif sekme/segment/nav, odak kenarı, seçili hap, metin bağlantısı, logo taban çizgisi, emir onayı işareti (`HR-04`).
- `AK-02` Seçili hapta `border-primary/30 bg-primary/10 text-primary` kullan.
- `AK-03` Sayfada en fazla bir dolu aksan bandı kullan.
- `AK-04` `primary`'yi uyarı, hata, kâr/zarar veya kategori için kullanma.
- `AK-05` Büyük gövde metninde `primary` kullanma.

---

## §8 Bileşen

### Buton — [`ui/button`](../../web/src/components/ui/button.jsx)

| Varyant | Sınıflar | Kullanım |
|---------|----------|----------|
| `default` | `bg-primary text-primary-foreground` | birincil eylem |
| `outline` | `border border-border bg-card`, hover `bg-secondary` | ikincil eylem |
| `destructive` | `bg-down/10 text-down` | tehlikeli eylemin ilk adımı |
| `ghost` | hover `bg-secondary` | ikon düğmesi |

- `BL-01` Onay modalındaki son silme adımında dolu `bg-destructive` kullan.
- `BL-02` Form ana eyleminde 48px yükseklik (`h-12`) kullan.
- `BL-03` Sayfa başlığındaki eylemde `PrimaryAction` / `GhostAction` kullan ([`Page`](../../web/src/components/Page.jsx); mobilde 44px, md+ 36px).

### Alan

- `BL-04` Alanda `bg-card border border-field rounded-[10px] h-12 text-body` kullan. İstisna: tablo üstündeki arama `h-11 md:h-10 text-ui`.
- `BL-05` Hover'da `border-muted-foreground`, odakta `border-primary` kullan. Alanda odak halkası veya dış parlama kullanma.
- `BL-06` Etiketi alanın üstüne `.label` ile koy. Etiket ile alan arası 8px (`mb-2` veya `space-y-2`).
- `BL-07` Her alana `autoComplete` ve `inputMode` ver.
- `BL-08` Auth alanlarında [`lib/authStyles.js`](../../web/src/lib/authStyles.js) kullan (mobilde 52px).
- `BL-09` Checkbox: 20px, `rounded-md`, seçiliyken dolu `bg-primary`.

### Segment ve hap

- `BL-10` Segment için yalnız [`Segment`](../../web/src/components/Segment.jsx) kullan; elle yazma. Dilim mobilde 44px, md+ 32px. Oluk: `bg-secondary p-1 rounded-[10px]`.
- `BL-11` Aktif dilim: `border-border bg-card shadow-card font-bold`. Pasif dilim: `border-transparent text-muted-foreground`.
- `BL-12` Hap için yalnız [`Pill`](../../web/src/components/ui/pill.jsx) kullan. `sm`: hazır tutar ve oran. `md`: varlık, döviz, para birimi. Seçili hap: `AK-02`.
- `BL-24` Kart seçici (az seçenek, açıklama gerekiyorsa; ör. Alım türü): `rounded-xl border p-3`, kategori tonunda ikon kutusu + ad + `text-micro` ipucu. Seçili kart: `border-primary/30 bg-primary/10`, ad `text-primary`. Kategori rengi yalnız ikonda.

### Kart ve liste

- `BL-13` Kart: `rounded-xl border border-border bg-card shadow-card`. Başlıklı blokta [`Section`](../../web/src/components/Section.jsx) kullan.
- `BL-14` Kartın içine kart koyma.
- `BL-15` KPI sırası: `.label` → değer (`text-title` veya `text-figure`, `.tabular`, `font-bold`) → rozet.
- `BL-16` Liste satırı en az 44px olsun. Solda sembol kutusu koy (`BL-33`).
- `BL-32` Değişim rozeti için yalnız [`DeltaChip`](../../web/src/components/DeltaChip.jsx) kullan. `sm`: liste satırı ve küçük kart. `md`: büyük fiyatın yanı.
- `BL-33` Sembol kutusu için yalnız [`SymbolBadge`](../../web/src/components/SymbolBadge.jsx) kullan. `sm` (32px): tablo ve açılır liste. `md` (40px): liste, başlık, pencere.
- `BL-34` Tabloda [`lib/tableStyles.js`](../../web/src/lib/tableStyles.js) sınıflarını kullan (`headRowCls`, `thCls`, `tdCls`). Tablo kartın kenarına kadar uzanır; ilk ve son hücre kart başlığıyla hizalıdır. Kaydırılan dar tablo kendi hücre boşluğunu yazar.
- `BL-17` Dağılım çubuğu: 6px yükseklik, `rounded-full`, dilim rengi `catOf().dot`, altında lejant.

### Sayfa ve katman

- `BL-18` Her panel sayfasını [`Page`](../../web/src/components/Page.jsx) ile yaz. Ayrı `<h1>` yazma.
- `BL-19` Modal için [`ui/modal`](../../web/src/components/ui/modal.jsx) kullan. `window.confirm` kullanma. Silme penceresinin başlığı varlığın adını yazar ("GARAN silinsin mi?").
- `BL-20` Liste içinden hızlı bakış için [`AssetDrawer`](../../web/src/components/AssetDrawer.jsx) kullan. Varlığın tam sayfası [`AssetDetail`](../../web/src/pages/AssetDetail.jsx) (`/market/:market/:symbol`); drawer ve panel ona bağlantı verir. İstisna: Piyasalar'daki BIST hissesi [`StockDetail`](../../web/src/components/market/StockDetail.jsx) kartını gösterir; lg altında aynı içerik `ui/modal` içindedir.
- `BL-21` Tam ekran yükleme için [`PageLoader`](../../web/src/components/PageLoader.jsx) kullan. Metni yalnız `sr-only` yaz.
- `BL-22` Kenar çubuğunda aktif öğe: `.nav-active text-primary`. Koyu temada `.nav-active` yazıyı `foreground`, ikonu `primary` yapar (`index.css`). Neden: kobalt yazı `secondary` zeminde 4.3:1 kalır.
- `BL-23` Logoyu [`AssayMark`](../../web/src/components/AssayMark.jsx) ile ekle. `<img>` kullanma. Neden: koyu temada görünmez olur.
- `BL-25` Bir eylemin sonucunu bildirmek için [`toast`](../../web/src/lib/toast.js) kullan: `toast.success` / `toast.error` / `toast.info`. Ayrı bildirim bileşeni yazma; `alert()` kullanma. Görünüm [`Toaster`](../../web/src/components/Toaster.jsx)'da: md+ sağ üst, mobilde üstte tam genişlik; `bg-popover`, `shadow-float`, `rounded-xl`; başarı ikonu `text-primary`, hata `text-destructive`, bilgi `text-muted-foreground`. 4 sn sonra kapanır; imleç üstündeyken süre durur. md+ sağdan kayarak, mobilde yukarıdan girer; solda 3px tür şeridi, altta kalan süre çubuğu. Kâr/zarar renkleri kullanılmaz (`IL-04`).
- `BL-26` Hata mesajını `apiErrorMessage(err, t)` ile üret. Form içi hata alanda kalır; formsuz eylemin (ör. izleme yıldızı) hatası `toast.error` ile gösterilir.
- `BL-27` İstek süren düğmede ikonun yerine `Loader2` + `animate-spin motion-reduce:animate-none` göster ve düğmeyi `disabled` yap.
- `BL-28` Sayfa içinde kendi kaydırması olan sabit panel/drawer `.scroll-quiet` alır: çubuk yalnız imleç üstündeyken görünür. Genel kaydırma çubuğu `index.css`'te ince ve `--input` renginde.
- `BL-29` Hesap, tema, dil ve sistem bilgisi (ortam, sürüm, API süresi) yalnız Ayarlar sayfasında ([`Account`](../../web/src/pages/Account.jsx), `/account`). Kenar çubuğu ve mobil Menü yalnız "Ayarlar" satırını gösterir; e-posta orada yazılmaz.
- `BL-30` Kesilen (`truncate`) metnin tamamını göstermek için [`ui/tooltip`](../../web/src/components/ui/tooltip.jsx) kullan. Bunun için `title` özniteliği kullanma. Görünüm: `bg-popover`, `border-border`, `shadow-float`, `rounded-lg`, `text-ui`; 300ms gecikme. İpucuna eylem veya bağlantı koyma.
  - Bir rakamın neye göre hesaplandığını açıklamak için de `ui/tooltip` kullanılabilir (ör. değişim çipinde taban kapanış). Koşul: rakamın yanında görünür bir etiket olur ("Bugün", "1 ay"). Neden: dokunmatik ekranda ipucu açılmaz; anlam yalnız ipucunda kalmamalı. Tetikleyici `tabIndex={0}` ve `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring` alır; klavyeyle de açılır ve odak görünür.
- `BL-31` Bir sayfada aynı işi yapan tek düğme olsun. Alarmın yeri sayfa başlığıdır: listeli sayfada (İzleme listesi, Piyasa, Portföy) [`AlertsButton`](../../web/src/components/AlertsButton.jsx), varlık sayfasında [`AlertButton`](../../web/src/components/AlertButton.jsx) (mobilde alt çubukta). Karta veya panele ikinci alarm düğmesi koyma; seçili varlığı `AlertsButton`'a `symbol` ile ver. Liste satırındaki eylem (ör. izleme yıldızı, Al/Sat) tekrar sayılmaz.
- `BL-35` "Sor" düğmesini [`Page`](../../web/src/components/Page.jsx) başlığa kendisi koyar (en sağda; telefonda yalnız ikon). Sayfada ayrı soru düğmesi veya kutusu yazma. Panel 2xl+ ekranda içeriğin yanında sütun, md ile 2xl arasında içeriğin üstünde (`bg-popover`), telefonda `ui/modal` penceresidir.

### Yardımcı sınıflar — [`index.css`](../../web/src/index.css)

| Sınıf | İş |
|-------|-----|
| `.label` | 11px (sabit, `text-micro`'ya bağlı değil), 600, büyük harf, `0.06em` tracking |
| `.tabular` | `tabular-nums` |
| `.nav-active` | aktif nav zemini |
| `.press` | basınca `scale(.97)` |
| `.modal-in`, `.rise`, `.step-in` | giriş animasyonları |

---

## §9 Hareket

- `HR-01` Renk/kenar/opaklık geçişi: `110ms` + `cubic-bezier(0,0,.38,.9)`.
- `HR-02` Sayfalar arası kart büyümesinde View Transitions API kullan: `navigate(to, { viewTransition: true })` + aynı `view-transition-name`. Süre `420ms` + `cubic-bezier(.2,.8,.2,1)`.
- `HR-03` Her animasyonu `prefers-reduced-motion` ile kapat.
- `HR-04` Kutlama hareketini yalnız emir onayında kullan ([`OrderSeal`](../../web/src/components/trading/OrderSeal.jsx)). Tiki sunucu cevabından önce çizme. Hareket 2 saniyede biter.
- `HR-05` Bulanık arka planı (`.order-veil`) yalnız emir penceresinde kullan. Öteki pencereler düz `bg-veil` perdesini kullanır.

---

## §10 Mobil

- `MB-01` Önce mobil yaz. Sınır `md`: altı telefon, üstü masaüstü.
- `MB-02` İki ayrı düzen gerekirse `md:hidden` / `hidden md:block` kullan.
- `MB-03` Alt gezinme çubuğu: `min-h-16` (64px), 4 sekme (Genel bakış, Portföy, Piyasalar, Menü). Sekmesi olmayan sayfada Menü seçili görünür;, `env(safe-area-inset-bottom)` payı.
- `MB-04` Sayfa kenar boşluğu: mobilde `px-4` (16px), md+ `px-8` (32px).
- `MB-05` Dokunma alanı en az 44px olsun.
- `MB-06` Ana eylemi (Alımı kaydet, Giriş yap, Hesap oluştur) altta sabit tut. Buton yaptığı işi fiille söyler ("Alımı kaydet", "Satışı kaydet"); adet/birim sayısı butona değil özet karta yazılır.
- `MB-07` Açılır katmanı `createPortal` ile sayfa köküne çiz. Neden: `transform` taşıyan ata `fixed` öğeyi yanlış konumlar.
- `MB-08` Açılır katman açıkken arka sayfayı kaydırma. Odağı katmana taşı.
- `MB-09` Sheet tutamağı: 36×4px, `bg-input`.
- `MB-10` Her ekranı 360, 375 ve 390px genişlikte, iki temada test et. Yatay taşma olmasın: `scrollWidth === innerWidth`.

---

## §11 Veri dürüstlüğü

- `VR-01` Elimizde olmayan piyasa verisini gösterme: sektör, F/K, PD/DD, piyasa değeri, temettü, emir defteri, haber, duyarlılık skoru. Tasarım girdisinde olsa da gösterme.
- `VR-02` Yapay zekâ cevabını yalnız "Ekrana sor" panelinde göster ([`AskPanel`](../../web/src/components/AskPanel.jsx)); ayrı yapay zekâ özeti kartı koyma. Panelde "yatırım tavsiyesi değildir" notu her zaman görünür. Özellik kapalıysa (API anahtarı yok) panel pasiftir: "Yakında" yazar, boş sohbet alanının kenarı kesikli olur, alan ve butonlar `disabled` olur, örnek cevap gösterilmez.
- `VR-03` Canlandırmayı gerçek veri gibi sunma. Üstüne "Canlandırma · gerçek istek değil" yaz.
- `VR-04` Rastgele üretilip canlı log gibi akan kutu kullanma.
- `VR-05` Temsilci seriyi (BIST 100, USD/TRY, gram altın) kullanıcının varlık değeri gibi gösterme. Altına etiketini yaz.

---

## §12 Sayı, tarih ve ad

Sayı biçimi arayüz dilinden bağımsızdır: İngilizcede de Türkçe biçim yazılır. Neden: sayı alanları da Türkçe biçimle çalışır.

- `SB-01` Ekrandaki sayıyı yalnız [`lib/format.js`](../../web/src/lib/format.js) ile yaz. Bileşende `Intl.NumberFormat` veya `toFixed` ile metin üretme.

| İş | Fonksiyon | Örnek |
|----|-----------|-------|
| tutar | `formatMoney` | `₺138,80`, `$121,60` |
| kâr/zarar, fark | `formatSignedMoney` | `+₺12,00`, `−₺3,50` |
| fiyat aralığı | `formatMoneyRange` | `₺137,20 – 141,90` |
| dar yerde tutar | `compactMoney` | `₺1,2 Mn` |
| değişim | `formatPct` | `+%27,99`, `−%0,82` |
| pay, oran | `formatShare` | `%62` |
| adet, gram | `formatQuantity` | `1,0451` |
| endeks, sade sayı | `num` | `11.073,51` |
| adet hacmi | `compact` | `74,1 Mn` |
| işlem hacmi | `compactAmount` | `₺10,1 Mr` |

- `SB-02` Para ve yüzde simgesini sayının önüne yaz.
- `SB-03` Değer yoksa `—` yaz. Sıfır yazma.
- `SB-04` Portföy ve Varlık takibi değerini TL yaz. Varlık dolarla alındıysa dolar karşılığını altına küçük yaz. Neden: satırlar toplamı tutmalı. İstisna: Düzenle ve Satış ekle penceresi alış para biriminde hesaplar, etiket bunu söyler ("Güncel değer (USD)").
- `SB-05` Aynı dönemin değişimini tek yerden hesapla: [`rangeChange`](../../web/src/components/market/rangeChange.js).
- `SB-06` Tarihi yalnız [`lib/date.js`](../../web/src/lib/date.js) → `formatDate(değer, dil, stil)` ile yaz.

| Stil | Örnek | Yer |
|------|-------|-----|
| `short` | 25 Ara | dar liste |
| `medium` | 25 Ara 2026 | tablo, liste |
| `long` | 25 Aralık 2026 | form, takvim, cümle |
| `month` | Aralık 2026 | aylık veri |
| `monthShort` | Ara | aylık tablo başlığı |
| `weekday` | 25 Aralık Cuma | güne göre gruplu liste |
| `time` | 14:05 | gün başlığı altındaki satır |
| `dateTime` | 25 Ara 14:05 | olay zamanı |

- `SB-07` Başlık, düğme ve etikette yalnız ilk harfi büyük yaz ("Güncel değer"). Özel ad ve `.label` hariç.
- `SB-08` Bir kavrama tek ad ver:

| Kavram | Ad |
|--------|----|
| sanal hesap ve emir sayfası | "Portföy" |
| elle tutulan kayıt sayfası | "Varlık takibi" |
| Varlık takibi'ne kayıt | "Alım ekle", "Satış ekle"; formun gönder düğmesi "Alımı kaydet". Başka sayfadan giden düğme "Varlık takibine ekle" |
| Portföy'de emir | "Al", "Sat". Bu iki sözü kayıt için kullanma |
| kazanç veya kayıp | "Kâr/zarar" |
| takip listesi | "İzleme listesi" |
| piyasa sayfası | "Piyasalar" |
| elde tutulan miktar | hissede "Adet", altında "Gram", dövizde ve karışık listede "Miktar" |
| bir varlığın toplam içindeki oranı | "Portföy payı". Yalnız "Pay" yazma: şirketteki pay ile karışır |

- `SB-09` Ekrana hesaplanmış bir sayı veya yeni bir terim eklersen kaydını [`concepts.json`](../../portfolio-service/Ask/concepts.json) dosyasına da ekle (Türkçe ve İngilizce). Hesabı veya adı değiştirirsen kaydı güncelle. Neden: "Ekrana sor" kavramları yalnız bu katalogdan açıklar.

---

## §13 Düzen ve boşluk

- `DZ-01` Kart iç boşluğu 16px (`p-4`, `px-4`). md+ ekranda büyütme. Landing ve giriş ekranları hariç.
- `DZ-02` Kartlar, sütunlar ve bloklar arası 16px (`gap-4`, `space-y-4`).
- `DZ-03` Yan sütun 360px. İstisna: alım formu 448px.
- `DZ-04` Sayfa genişliğini [`Page`](../../web/src/components/Page.jsx) verir (en çok 1536px). Sayfada ayrı `max-w-*` yazma. İstisna: metin ve tek kutulu hata ekranı.
- `DZ-05` Her sayfaya `meta` satırı ver. Neden: başlık yüksekliği sayfadan sayfaya değişmez.

---

## Açık konular

Kod tek bir değere bağlı değil. Karar verilince kurala dönüşür.

- Ağırlık role bağlı değil. §4 tablosu izinli değerleri verir, hangi rolde hangisi yazmaz.
- `rounded-[10px]` için token yok; her yerde elle yazılıyor.
- `font-mono` ve `font-display` Plus Jakarta Sans'a bağlı. Ad yanıltıcı; [`authStyles.js`](../../web/src/lib/authStyles.js) alanda `font-mono` kullanıyor.
- `rounded-lg` (12px) ile `rounded-xl` (12px) aynı değeri veriyor.
- [`index.css`](../../web/src/index.css) `--radius` yorumu "8 — buton, alan" diyor; butonlar 10px.
- İkon düğmeleri etiketi `title` ile gösteriyor (HoldingsList, AssetDrawer, `Segment` `iconOnly`, WatchButton, WatchlistPanel). `ui/tooltip`'e geçip geçmeyecekleri karar verilmedi.
