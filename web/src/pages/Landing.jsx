import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown, ArrowRight, Calculator, CandlestickChart, Database, History, KeyRound, LineChart, Search,
  Server, Star, Table2, Wallet, Zap,
} from 'lucide-react'
import { APP_NAME } from '../lib/app'
import { TECH, DEFAULT_TECH } from '../lib/stack'
import { useAuth } from '../contexts/AuthContext'
import { TechBrief, TechPlace } from '../components/landing/TechBrief'
import { catOf } from '../lib/assetColors'
import { cn } from '../lib/utils'
import { AssayMark } from '../components/AssayMark'
import { ThemeSwitch } from '../components/ThemeSwitch'

/*
  Landing — Warm Editorial'ın tanıtım yüzeyi. Düzen: her bölüm tek fikir; solda metin + 3 satır, sağda
  uygulamanın bir parçası (örnek veriyle, üstünde "Örnek görünüm" yazar — VR-03). Bölümler sol/sağ dönüşümlü.
*/

const wrap = 'mx-auto max-w-[1200px] px-4 md:px-8'
// Masaüstünde içerik kenarlarından inen dikey raylar; bölüm çizgileriyle birlikte "çizim kâğıdı" çerçevesi
const railed = 'lg:border-x lg:border-border'

// Bölüm çizgisinin raylarla kesiştiği köşelerdeki + işaretleri (yalnız lg+, raylarla birlikte)
function Seam() {
  const plus = 'absolute top-0 hidden h-[11px] w-[11px] -translate-y-1/2 lg:block'
  const mark = (
    <svg viewBox="0 0 11 11" className="h-full w-full text-input" aria-hidden="true">
      <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0" aria-hidden="true">
      <div className="relative mx-auto max-w-[1200px]">
        <span className={cn(plus, 'left-0 -translate-x-1/2')}>{mark}</span>
        <span className={cn(plus, 'right-0 translate-x-1/2')}>{mark}</span>
      </div>
    </div>
  )
}

// Ana çağrı: oturum yoksa davet isteği formu (kayıt yalnız davetle), varsa doğrudan uygulama
function Cta({ session, className, children }) {
  return session ? (
    <Link to="/overview" className={className}>{children ?? 'Uygulamaya git'}</Link>
  ) : (
    <Link to="/register" className={className}>{children ?? 'Davet iste'}</Link>
  )
}

/* ---------- ortak parçalar ---------- */

function Eyebrow({ children, className }) {
  return <div className={cn('label text-muted-foreground', className)}>{children}</div>
}

// Harness'taki ikonlu satır listesi: ikon + kısa başlık + tek cümle, aralarında hairline
function Rows({ items }) {
  return (
    <ul className="mt-8 divide-y divide-border border-y border-border">
      {items.map(([Icon, t, d]) => (
        <li key={t} className="flex gap-4 py-4">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div>
            <div className="text-body font-semibold text-foreground">{t}</div>
            <p className="mt-0.5 text-ui text-muted-foreground">{d}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Chips({ items }) {
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      {items.map((c) => (
        <span key={c} className="rounded-full border border-border bg-card px-2.5 py-1 text-micro font-medium text-muted-foreground">{c}</span>
      ))}
    </div>
  )
}

// Sağdaki görsel kutusu: kart + "Örnek görünüm" etiketi (veri gerçek değil)
function Sample({ children, className }) {
  return (
    <div className={cn('rounded-xl border border-border bg-card p-5 shadow-card md:p-6', className)}>
      <div className="mb-4 text-micro text-muted-foreground">Örnek görünüm · gerçek veri değil</div>
      {children}
    </div>
  )
}

function Feature({ id, title, body, rows, chips, visual, flip }) {
  return (
    <section id={id} className="relative scroll-mt-4 border-t border-border">
      <Seam />
      <div className={cn(wrap, railed, 'py-14 md:py-24')}>
        <div className="reveal grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className={cn(flip && 'lg:order-2')}>
            <h2 className="text-head font-bold text-foreground md:text-display">{title}</h2>
            <p className="mt-4 max-w-[52ch] text-body text-muted-foreground">{body}</p>
            <Rows items={rows} />
            {chips && <Chips items={chips} />}
          </div>
          <div className={cn(flip && 'lg:order-1')}>{visual}</div>
        </div>
      </div>
    </section>
  )
}

/* ---------- örnek görseller ---------- */

const pctText = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')}%`

function PortfolioSample({ className }) {
  const parts = [['Stock', 'Hisse', 62], ['Gold', 'Altın', 25], ['Cash', 'Nakit', 13]]
  return (
    <Sample className={className}>
      <Eyebrow>Toplam değer</Eyebrow>
      <div className="tabular mt-1 text-title font-bold text-foreground">248.350 ₺</div>
      <span className="chip-up tabular mt-2 inline-block rounded-sm px-1.5 text-micro font-semibold">+1,24% bugün</span>
      <div className="mt-6 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-secondary">
        {parts.map(([k, , p]) => <div key={k} className={catOf(k).dot} style={{ width: `${p}%` }} />)}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {parts.map(([k, l, p]) => (
          <div key={k} className="flex items-center gap-1.5 text-micro text-muted-foreground">
            <i className={cn('h-2 w-2 rounded-full', catOf(k).dot)} aria-hidden="true" />
            {l} <span className="tabular font-semibold text-foreground">%{p}</span>
          </div>
        ))}
      </div>
    </Sample>
  )
}

// Hero zemini: soluk, akan fiyat çizgileri. Dalga periyotları genişliği tam böldüğü için
// çizginin başı ile sonu aynı yükseklikte → iki kopya yan yana dikişsiz döner. Veri değil, dekor.
const LINE_W = 1200
function wave(base, parts) {
  const pts = []
  for (let x = 0; x <= LINE_W; x += 12) {
    const y = parts.reduce((s, [amp, k, ph]) => s + amp * Math.sin((2 * Math.PI * k * x) / LINE_W + ph), base)
    pts.push(`${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`)
  }
  return pts.join(' ')
}
const HERO_LINES = [
  [wave(150, [[38, 2, 0.4], [14, 7, 1.1], [6, 17, 2]]), 'hsl(var(--muted-foreground) / .3)'],
  [wave(240, [[30, 3, 2.1], [12, 9, 0.3], [5, 21, 1.4]]), 'hsl(var(--input))'],
  [wave(320, [[24, 1, 1.2], [10, 11, 2.4], [4, 23, 0.6]]), 'hsl(var(--border))'],
]

function HeroLines() {
  const svg = (
    <svg viewBox={`0 0 ${LINE_W} 400`} preserveAspectRatio="none" className="h-full w-1/2 shrink-0">
      {HERO_LINES.map(([d, color]) => (
        <path key={d} d={d} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
  return (
    <div className="hero-lines pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="hero-lines-track flex h-full">{svg}{svg}</div>
    </div>
  )
}

// Hero: varlık kutucukları düşüp birleşir, ardından portföy kartı belirir; 10 sn döngü (index.css .bubble/.card-form).
// Konumlar kart merkezine göre px: [etiket, tür, x0, y0 (başlangıç), x1, y1 (iniş), gecikme sn]
const BUBBLES = [
  ['THYAO', 'Stock', -120, -260, -105, -45, 0],
  ['USD', 'Cash', 40, -300, 25, -75, 0.12],
  ['Gram altın', 'Gold', 125, -240, 100, -20, 0.24],
  ['ASELS', 'Stock', -40, -320, -45, 35, 0.36],
  ['EUR', 'Cash', 95, -280, 80, 55, 0.48],
]

function HeroAssemble() {
  return (
    <div className="relative">
      <PortfolioSample className="card-form" />
      {BUBBLES.map(([label, type, x0, y0, x1, y1, d]) => (
        <span
          key={label}
          className="bubble pointer-events-none absolute left-1/2 top-1/2"
          style={{ '--x0': `${x0}px`, '--y0': `${y0}px`, '--x1': `${x1}px`, '--y1': `${y1}px`, '--d': `${d}s` }}
          aria-hidden="true"
        >
          <span className="flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-3 py-1.5 text-ui font-semibold text-foreground shadow-card">
            <i className={cn('h-2 w-2 rounded-full', catOf(type).dot)} />{label}
          </span>
        </span>
      ))}
    </div>
  )
}

function HoldingsSample() {
  const rows = [
    ['Stock', 'TH', 'THYAO', '120 adet · ort. 284,10 ₺', '38.430 ₺', 12.72],
    ['Gold', 'AU', 'Gram altın', '15 gr · ort. 5.910 ₺', '93.640 ₺', 5.63],
    ['Cash', 'US', 'Dolar', '1.000 $ · ort. 41,20 ₺', '50.300 ₺', 22.09],
  ]
  return (
    <Sample>
      <ul className="divide-y divide-border">
        {rows.map(([type, mono, name, sub, value, pl]) => (
          <li key={name} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg text-micro font-bold', catOf(type).tint, catOf(type).text)}>{mono}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-ui font-semibold text-foreground">{name}</span>
              <span className="tabular block truncate text-micro text-muted-foreground">{sub}</span>
            </span>
            <span className="text-right">
              <span className="tabular block text-ui font-semibold text-foreground">{value}</span>
              <span className={cn('tabular text-micro font-semibold', pl >= 0 ? 'text-up' : 'text-down')}>{pctText(pl)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Sample>
  )
}

function MarketSample() {
  const rows = [['THYAO', 'Türk Hava Yolları', '320,25', 0.39], ['ASELS', 'Aselsan', '345,50', 0.22], ['AKBNK', 'Akbank', '69,95', -0.21]]
  return (
    <Sample>
      <div className="flex items-center justify-between">
        <span className="text-body font-semibold text-foreground">BIST 30</span>
        <span className="text-micro text-muted-foreground">10 dk gecikmeli</span>
      </div>
      <ul className="mt-3 divide-y divide-border">
        {rows.map(([s, n, p, c]) => (
          <li key={s} className="flex items-center gap-3 py-3">
            <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg text-micro font-bold', catOf('Stock').tint, catOf('Stock').text)}>{s.slice(0, 2)}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-ui font-semibold text-foreground">{s}</span>
              <span className="block truncate text-micro text-foreground">{n}</span>
            </span>
            <span className="text-right">
              <span className="tabular block text-ui font-semibold text-foreground">{p} ₺</span>
              <span className={cn('tabular inline-block rounded-sm px-1.5 text-micro font-semibold', c >= 0 ? 'chip-up' : 'chip-down')}>{pctText(c)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Sample>
  )
}

function WatchSample() {
  const rows = [['FROTO', '73,15', '73,75', 0.82], ['SAHOL', '87,30', '85,20', -2.41], ['ISCTR', '13,29', '13,55', 1.96]]
  return (
    <Sample>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-6 border-b border-border pb-2">
        <Eyebrow>Varlık</Eyebrow>
        <Eyebrow className="text-right">Eklendiğinde → bugün</Eyebrow>
        <Eyebrow className="text-right">Değişim</Eyebrow>
      </div>
      {rows.map(([s, a, n, c]) => (
        <div key={s} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-b border-border py-3 last:border-b-0">
          <span className="flex items-center gap-2 text-ui font-semibold text-foreground">
            <Star className="h-3.5 w-3.5 fill-current text-primary" aria-hidden="true" />{s}
          </span>
          <span className="tabular text-right text-ui text-muted-foreground">{a} → <span className="text-foreground">{n}</span></span>
          <span className={cn('tabular w-16 text-right text-ui font-semibold', c >= 0 ? 'text-up' : 'text-down')}>{pctText(c)}</span>
        </div>
      ))}
    </Sample>
  )
}

// Bir fiyat isteğinin yolu: dikey adım kartları, aralarında bağlantı çizgisi
const FLOW = [
  ['Tarayıcı', 'React', 'Ekranda bir fiyat istenir.'],
  ['Giriş kapısı', 'nginx', 'Sayfayı verir, /api isteğini servise iletir.'],
  ['Kimlik', 'Ory Kratos', 'Oturum çerezi doğrulanır.'],
  ['Servis', 'market-service', 'Önce Redis önbelleğine bakar.'],
  ['Kaynak', 'Yahoo · Frankfurter', 'Önbellek boşsa çağrılır, sonuç 5 dk saklanır.'],
]

function FlowSample() {
  return (
    <ol className="mx-auto max-w-[420px]">
      {FLOW.map(([l, t, d], i) => (
        <li key={l}>
          <div className="rounded-xl border border-border bg-card p-4 shadow-card">
            <Eyebrow>{l}</Eyebrow>
            <div className="mt-1 text-body font-semibold text-foreground">{t}</div>
            <p className="mt-0.5 text-ui text-muted-foreground">{d}</p>
          </div>
          {i < FLOW.length - 1 && <div className="mx-auto h-6 w-px bg-input" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  )
}

/* ---------- teknoloji anlatımı: kodsuz, üç parça (lib/techBrief.js) ---------- */

function TechDetail({ tech }) {
  return (
    <article className="rounded-xl border border-border bg-card p-5 shadow-card md:p-8">
      <div className="mb-6 flex items-center gap-3 border-b border-border pb-5">
        <span className="text-foreground [&>svg]:h-7 [&>svg]:w-7">{tech.icon}</span>
        <div>
          <h3 className="text-figure font-bold text-foreground">{tech.name}</h3>
          <Eyebrow>{tech.role}</Eyebrow>
        </div>
      </div>
      <TechPlace slug={tech.slug} />
      <div className="mt-6">
        <TechBrief slug={tech.slug} />
      </div>
    </article>
  )
}

const TRADEOFFS = [
  ['Piyasa verisi Postgres\'te tutulmuyor', 'Veritabanı yalnızca portföy ve işlemler için. Fiyatlar Redis\'te yaşar ve bayatlar. Kalıcı fiyat tarihçesi yok.'],
  ['BIST 30 araması sunucuya gitmiyor', '30 satır için ağ turu ya da DB indeksi kurmak abartı olurdu. Filtre tarayıcıda; boş dönerse tüm BIST evreni sorgulanıyor.'],
  ['Elde olmayan veri uydurulmuyor', 'Sektör bilgisi, F/K, piyasa değeri, emir defteri ve haber akışını hiçbir kaynağımız vermiyor. Ekranda örnek veriyle yer doldurulmuyor.'],
  ['TradingView widget\'ı kaldırıldı', 'Ücretsiz widget BIST sembollerinde varsayılana düşüyordu. Sebep lisans kısıtıydı, kod hatası değil. Yerine veriyi kendimiz beslediğimiz Lightweight Charts kondu.'],
]

const NAV_LINKS = [
  ['#ne', 'Ne yapıyor'],
  ['#akis', 'Nasıl çalışıyor'],
  ['#teknoloji', 'Teknolojiler'],
]

export default function Landing() {
  const [active, setActive] = useState(DEFAULT_TECH)
  const activeTech = TECH.find((t) => t.slug === active) ?? TECH[0]
  const { session } = useAuth()

  const primaryBtn = 'press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 py-3 text-ui font-semibold text-primary-foreground hover:opacity-90'
  const ghostBtn = 'press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-border bg-card px-5 py-3 text-ui font-semibold text-foreground hover:bg-secondary'

  return (
    <div className="min-h-dvh bg-background text-muted-foreground dark:bg-transparent">
      {/* ---------- NAV ---------- */}
      <div className={cn(wrap, railed)}>
        <nav className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AssayMark className="h-[26px] w-[26px]" />
            <b className="hidden text-body font-bold text-foreground min-[400px]:inline">{APP_NAME}</b>
          </div>
          <div className="hidden gap-6 text-ui font-medium md:flex">
            {NAV_LINKS.map(([href, label]) => (
              <a key={href} href={href} className="text-muted-foreground hover:text-foreground">{label}</a>
            ))}
          </div>
          <div className="flex items-center gap-1 sm:gap-3">
            <ThemeSwitch iconOnly />
            <span className="mx-2 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            {session ? (
              <Cta session={session} className="press inline-flex min-h-11 items-center whitespace-nowrap rounded-[10px] bg-primary px-4 py-2.5 text-ui font-semibold text-primary-foreground hover:opacity-90" />
            ) : (
              <>
                <Link to="/login" reloadDocument className="inline-flex min-h-11 items-center whitespace-nowrap px-2 py-2.5 text-ui font-semibold text-foreground hover:underline hover:underline-offset-4">
                  Giriş yap
                </Link>
                <Link to="/register" className="press inline-flex min-h-11 items-center whitespace-nowrap rounded-[10px] bg-primary px-4 py-2.5 text-ui font-semibold text-primary-foreground hover:opacity-90">
                  Davet iste
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>

      {/* ---------- HERO ---------- */}
      <header className="relative overflow-hidden border-t border-border">
        <Seam />
        {/* Dekor: akan fiyat çizgileri (HR-03: hareketi azalt'ta durur) */}
        <HeroLines />
        <div className={cn(wrap, railed, 'relative grid items-center gap-10 py-12 md:py-24 lg:grid-cols-[7fr_5fr] lg:gap-16')}>
          <div>
            {/* Sakin başlık: hero boyu (60px) ve negatif harf aralığı yerine 44px, normal aralık */}
            <h1 className="max-w-[22ch] text-title font-bold tracking-normal text-foreground md:text-display">
              Hisse, altın ve döviz yatırımlarını tek yerden izle.
            </h1>
            <p className="mt-5 max-w-[50ch] text-body text-muted-foreground">
              Alımlarını gir; güncel değeri, kârı ve zararı Assay hesaplasın. Arkasında .NET, React ve
              Docker ile kurulmuş bir sistem var; nasıl çalıştığı da bu sayfada.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Cta session={session} className={primaryBtn} />
              <a href="#akis" className={ghostBtn}>
                Nasıl çalışıyor <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <HeroAssemble />
        </div>
      </header>

      {/* ---------- ANAHTAR TEKNOLOJİLER ŞERİDİ (Harness'taki metrik şeridi gibi) ---------- */}
      <section className="relative border-t border-border">
        <Seam />
        <div className={cn(wrap, railed, 'py-6')}>
          <dl className="flex flex-wrap justify-center gap-x-10 gap-y-3">
            {[['Bulut', 'AWS'], ['Orkestrasyon', 'Kubernetes'], ['Yapay zekâ', 'Yerel model']].map(([k, v]) => (
              <div key={k} className="flex items-center gap-2.5">
                <dt className="label text-muted-foreground">{k}</dt>
                <dd className="rounded-lg bg-secondary px-2.5 py-1 text-ui font-semibold text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------- NE YAPIYOR — sol/sağ dönüşümlü ---------- */}
      <Feature
        id="ne"
        title="Her alımı bir kez gir, gerisi hesaplanır"
        body="Adet, fiyat ve tarih yeterli. Aynı varlıktan tekrar aldığında ortalama maliyet kendiliğinden güncellenir."
        rows={[
          [Wallet, 'Varlık takibi', 'Hisse, altın ve döviz tek listede, TL ya da dolar bazında.'],
          [Calculator, 'Ağırlıklı ortalama maliyet', 'Her yeni alımda maliyet yeniden hesaplanır.'],
          [History, 'İşlem geçmişi', 'Varlık silinse bile alım ve satışların kaydı kalır.'],
        ]}
        chips={['TRY / USD', 'Gerçekleşen kâr/zarar', 'Tarihli alım']}
        visual={<HoldingsSample />}
      />
      <Feature
        flip
        title="BIST 30, altın ve döviz bir bakışta"
        body="Fiyat, günlük değişim, günün ve 52 haftanın aralığı. Bir hisseye tıklayınca fiyat geçmişi açılır."
        rows={[
          [CandlestickChart, 'BIST 30 tablosu', 'Yükselene, düşene ya da hacme göre sırala.'],
          [LineChart, 'Fiyat geçmişi', '1 aydan 5 yıla kadar grafik.'],
          [Search, 'Sembol arama', 'BIST ve ABD borsalarında isimle ya da kodla ara.'],
        ]}
        chips={['Gram altın', 'USD / EUR / GBP', '10 dk gecikmeli']}
        visual={<MarketSample />}
      />
      <Feature
        title="Almadan takip et"
        body="İlgilendiğin varlığı listeye ekle. Eklediğin günkü fiyat saklanır, o günden bu yana ne olduğunu görürsün."
        rows={[
          [Star, 'Tek dokunuşla ekle', 'Varlık sayfasındaki yıldızla.'],
          [Table2, 'Eklendiğinden beri', 'Eklenme fiyatı ve o günden bu yana değişim.'],
          [Zap, 'Kısa özet', 'Bugün kaç varlık yükseldi, en iyisi ve en kötüsü hangisi.'],
        ]}
        visual={<WatchSample />}
      />

      {/* ---------- NASIL ÇALIŞIYOR ---------- */}
      <Feature
        id="akis"
        flip
        title="Bir fiyat isteğinin yolu"
        body="Ekranda gördüğün her fiyat aynı yoldan gelir. Sık istenen fiyatlar önbellekte bekler, dış kaynağa her seferinde gidilmez."
        rows={[
          [Server, 'Tek giriş kapısı', 'Dışarıya yalnız nginx açık; servisler içeride kalır.'],
          [KeyRound, 'Oturum her istekte doğrulanır', 'Herkes yalnız kendi verisini görür.'],
          [Database, 'Önce önbellek', 'Redis\'te varsa yanıt hemen döner; yoksa kaynaktan alınıp saklanır.'],
        ]}
        visual={<FlowSample />}
      />

      {/* ---------- TEKNOLOJİLER — solda liste, sağda seçilenin anlatımı ---------- */}
      <section id="teknoloji" className="relative scroll-mt-4 border-t border-border">
        <Seam />
        <div className={cn(wrap, railed, 'py-14 md:py-24')}>
          <div className="reveal mx-auto max-w-[62ch] text-center">
            <h2 className="text-head font-bold text-foreground md:text-display">Assay&apos;ın arkasındaki teknolojiler</h2>
            <p className="mt-4 text-body text-muted-foreground">
              Her biri için kısaca: neden tercih edildi, nasıl uygulandı, ne kazandırdı.
            </p>
          </div>

          {/* mobil: 2 sütun ızgara; dokununca teknolojinin kendi sayfası açılır */}
          <div className="mt-10 grid grid-cols-2 gap-2 md:hidden">
            {TECH.map((x) => (
              <Link
                key={x.slug}
                to={`/landing/tech/${x.slug}`}
                viewTransition
                style={{ viewTransitionName: `tech-${x.slug}` }}
                className="press flex min-h-[52px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 shadow-card hover:border-input"
              >
                <span className="shrink-0 text-foreground [&>svg]:h-5 [&>svg]:w-5">{x.icon}</span>
                <span className="min-w-0">
                  <span className="block text-ui font-semibold leading-tight text-foreground">{x.name}</span>
                  <span className="block truncate text-micro text-muted-foreground">{x.role}</span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-12 hidden gap-6 md:grid lg:grid-cols-[260px_minmax(0,1fr)]">
            <nav className="h-max overflow-hidden rounded-xl border border-border bg-card shadow-card lg:sticky lg:top-4">
              {TECH.map((x) => {
                const on = x.slug === active
                return (
                  <button
                    key={x.slug}
                    type="button"
                    onClick={() => setActive(x.slug)}
                    aria-current={on ? 'true' : undefined}
                    className={cn('flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left last:border-b-0', on ? 'nav-active' : 'hover:bg-secondary')}
                  >
                    <span className={cn(on ? 'text-primary' : 'text-muted-foreground', '[&>svg]:h-5 [&>svg]:w-5')}>{x.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-ui text-foreground', on && 'font-semibold')}>{x.name}</span>
                      <span className="block truncate text-micro text-muted-foreground">{x.role}</span>
                    </span>
                  </button>
                )
              })}
            </nav>
            <div className="min-w-0">
              <TechDetail tech={activeTech} />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- BİLİNÇLİ ÖDÜNLER ---------- */}
      <section className="relative border-t border-border">
        <Seam />
        <div className={cn(wrap, railed, 'py-14 md:py-24')}>
        <div className="reveal grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <div>
            <h2 className="text-head font-bold text-foreground md:text-display">Bilinçli ödünler</h2>
            <p className="mt-4 max-w-[44ch] text-body text-muted-foreground">
              Her yer üretim standardında değil. Nerede bilerek basit tuttuğumu yazmak, hatalarla karışmasını önlüyor.
            </p>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {TRADEOFFS.map(([h, d]) => (
              <li key={h} className="py-5">
                <h3 className="text-body font-semibold text-foreground">{h}</h3>
                <p className="mt-1 text-ui text-muted-foreground">{d}</p>
              </li>
            ))}
          </ul>
        </div>
        </div>
      </section>

      {/* ---------- KAPANIŞ — sayfadaki TEK dolu aksan bandı (AK-03) ---------- */}
      <section className="relative border-t border-border">
        <Seam />
        <div className={cn(wrap, railed, 'py-14 md:py-24')}>
          <div className="reveal rounded-2xl bg-primary px-6 py-12 text-center shadow-float md:py-20">
            <h2 className="mx-auto max-w-[22ch] text-head font-bold text-primary-foreground md:text-display">
              Bitmiş bir ürün değil, süren bir proje.
            </h2>
            <p className="mx-auto mt-4 max-w-[52ch] text-body text-primary-foreground/85">
              Kod açık, kararlar dokümanda. Hesap aç, kendi portföyünü dene.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Cta session={session} className="press inline-flex min-h-11 w-full items-center justify-center rounded-[10px] bg-card px-5 py-3 text-center text-ui font-semibold text-foreground hover:opacity-90 sm:w-auto">
                {session ? 'Uygulamaya git' : 'Davet iste'} <ArrowRight className="ml-1 inline h-4 w-4" aria-hidden="true" />
              </Cta>
              {!session && (
                <Link to="/login" reloadDocument className="text-ui font-semibold text-primary-foreground underline underline-offset-4">
                  Zaten hesabın var mı? Giriş yap
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-border">
        <Seam />
        <div className={cn(wrap, railed, 'py-10')}>
          {/* Veri sağlayıcılarının kullanım koşulları için: ticari kullanım ve ürünleştirme yok */}
          <p className="max-w-[80ch] text-micro text-muted-foreground">
            {APP_NAME} kişisel ve eğitim amaçlı bir projedir. Ticari bir amacı yoktur, ürün olarak sunulmaz ve
            ücret alınmaz. Piyasa verileri Yahoo Finance, Twelve Data ve Frankfurter&apos;den alınır; {APP_NAME}&apos;ın
            bu sağlayıcılarla bir bağlantısı yoktur ve veriler onların kullanım koşullarına tabidir.
            {/* Lightweight Charts Apache-2.0 NOTICE: grafikteki logo kapalı, atıf burada (PriceChart.jsx) */}
            {' '}Grafikler{' '}
            <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
              TradingView
            </a>
            {' '}Lightweight Charts™ ile çizilir.
          </p>
          <div className="mt-4 flex flex-wrap justify-between gap-4 text-micro text-muted-foreground">
            <span>{APP_NAME} · Kişisel portföy takibi</span>
            <span>Fiyatlar gecikmeli olabilir · Yatırım tavsiyesi değildir</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
