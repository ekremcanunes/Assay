import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { ChartPie, LayoutDashboard, CandlestickChart, NotebookPen, Wallet, Menu, PiggyBank, Settings, Star, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { APP_NAME } from '@/lib/app'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { AssayMark } from '@/components/AssayMark'
import { StatusBar } from '@/components/StatusBar'
import AskPanel from '@/components/AskPanel'
import OrderDialog from '@/components/trading/OrderDialog'
import { AskContext } from '@/contexts/AskContext'
import { OrderContext } from '@/contexts/OrderContext'

// Canlı sistem tarih/saati (durum şeridi)
function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

// Panelin açık olması sayfalar ve oturumlar arası kalıcıdır. Panel yalnız içeriğin yanında durduğu 2xl+ ekranda
// açık başlar; daha dar ekranda içeriği örterdi.
const ASK_KEY = 'askOpen'
function useAskState() {
  const [open, setOpen] = useState(() => localStorage.getItem(ASK_KEY) === '1' && window.matchMedia('(min-width: 96rem)').matches)
  const [symbol, setSymbol] = useState(null)
  return useMemo(() => {
    const set = (next) => {
      setOpen(next)
      localStorage.setItem(ASK_KEY, next ? '1' : '0')
    }
    return { open, toggle: () => set(!open), close: () => set(false), symbol, setSymbol }
  }, [open, symbol])
}

const sectionCls = 'px-2.5 pb-1.5 pt-4 label text-muted-foreground'

function NavItem({ to, label, icon: Icon, end, className }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-ui',
          className,
          isActive
            ? 'nav-active font-semibold text-primary'
            : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      {label}
    </NavLink>
  )
}

// Mobil alt çubuk sekmesi — dokunma hedefi 64px, aktifte kobalt + altta nokta
function TabItem({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'relative flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 px-0.5',
          isActive ? 'text-primary' : 'text-muted-foreground'
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="h-[22px] w-[22px] shrink-0" />
          <span className={cn('w-full truncate text-center text-micro', isActive && 'font-semibold')}>{label}</span>
          {isActive && <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />}
        </>
      )}
    </NavLink>
  )
}

export default function Layout() {
  const { session } = useAuth()
  const { t } = useLanguage()
  const now = useClock()
  const [menuOpen, setMenuOpen] = useState(false)
  const ask = useAskState()
  const mainRef = useRef(null)
  const { pathname } = useLocation()
  const navType = useNavigationType()
  // Emir penceresi her sayfada açılır; sayfa değişince (geri tuşu dahil) kapanır
  const [order, setOrder] = useState(null) // { side, symbol, at }
  const openOrder = useCallback((side, symbol) => setOrder({ side, symbol, at: pathname }), [pathname])

  // Yeni sayfaya geçince en üstten başla (mobilde belge, masaüstünde main kayar).
  // Geri/ileri (POP) dokunulmaz: tarayıcı eski konumu kendisi geri getirir.
  useEffect(() => {
    if (navType === 'POP') return
    window.scrollTo(0, 0)
    mainRef.current?.scrollTo(0, 0)
  }, [pathname, navType])

  const email = session?.identity?.traits?.email ?? ''
  const initials = (email.slice(0, 2) || '··').toUpperCase()

  const generalNav = [
    { to: '/overview', label: t('nav.overview'), short: t('nav.overviewShort'), icon: LayoutDashboard },
    { to: '/portfolio', label: t('nav.portfolio'), short: t('nav.portfolio'), icon: ChartPie },
  ]
  const marketNav = [
    { to: '/market', label: t('nav.market'), short: t('nav.marketShort'), icon: CandlestickChart },
  ]
  // Alt çubuk 4 sekmede kalır (MB-03): aşağıdakiler masaüstünde kenar çubuğunda, mobilde Menü'de.
  const walletItem = { to: '/wallet', label: t('nav.wallet'), icon: Wallet }
  const watchItem = { to: '/watchlist', label: t('nav.watchlist'), icon: Star }
  const simItem = { to: '/simulator', label: t('nav.simulator'), icon: PiggyBank }
  const trackItem = { to: '/tracking', label: t('nav.tracking'), icon: NotebookPen }
  // Alt çubukta sekmesi olmayan sayfada "Menü" seçili görünür: kullanıcı nerede olduğunu bilir
  const inMenu = ['/wallet', '/watchlist', '/simulator', '/tracking', '/account'].some((p) => pathname.startsWith(p))

  // Hesap, tema ve dil Ayarlar sayfasında (/account). Kenar çubuğunda yalnız baş harfli tek satır:
  // e-posta burada yazılmaz, kırpılmaz; tamamı Ayarlar'da görünür.
  const settingsItem = (
    <NavLink
      to="/account"
      className={({ isActive }) =>
        cn(
          'flex h-11 items-center gap-2.5 rounded-lg px-2 text-ui',
          isActive ? 'nav-active font-semibold text-primary' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
        )
      }
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary text-micro font-bold text-foreground">{initials}</span>
      <span className="min-w-0 flex-1 truncate">{t('nav.settings')}</span>
      <Settings className="h-4 w-4 shrink-0" />
    </NavLink>
  )

  return (
    <AskContext.Provider value={ask}>
    <OrderContext.Provider value={openOrder}>
    <div className="min-h-dvh text-foreground md:flex md:h-dvh">
      {/* Masaüstü kenar çubuğu — mobilde alt çubuk + menü sayfası devralır */}
      <aside className="hidden w-[224px] shrink-0 flex-col gap-0.5 border-r border-border bg-card px-3 py-3 md:flex">
        {/* Marka rozeti — ana sayfaya gider ("/" oturuma göre Genel Bakış ya da landing) */}
        <Link to="/" className="mb-1 flex items-center gap-2.5 rounded-lg px-1.5 pb-3 pt-1 hover:opacity-80">
          <AssayMark className="h-[26px] w-[26px] shrink-0" />
          {/* Yalnızca marka — kullanıcı bilgisi alttaki kartta */}
          <span className="truncate text-body font-bold leading-tight text-foreground">{APP_NAME}</span>
        </Link>

        <nav className="mt-2 flex flex-col gap-0.5">
          <div className={sectionCls}>{t('nav.sectionGeneral')}</div>
          {generalNav.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
          <NavItem {...walletItem} />

          <div className={sectionCls}>{t('nav.sectionMarket')}</div>
          {marketNav.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
          <NavItem {...watchItem} />
          <NavItem {...simItem} />

          {/* Elle tutulan kayıt: sanal hesaptan ayrı durur */}
          <div className={sectionCls}>{t('nav.sectionOwn')}</div>
          <NavItem {...trackItem} />
        </nav>

        {/* Alt blok: Ayarlar (hesap, tema, dil) */}
        <div className="mt-auto">{settingsItem}</div>
      </aside>

      {/* Bone içerik tuvali — padding'i Page bileşeni yönetir (başlık kenara yapışsın diye) */}
      {/* Mobilde kaydırmayı belge yapar (adres çubuğu gizlenebilsin); md+ eski düzen.
          Alt çubuğun altında içerik kalmasın diye çubuk yüksekliği + iPhone ana ekran çizgisi kadar boşluk */}
      {/* relative: içerideki sr-only (absolute) öğeler belgeyi uzatıp ikinci kaydırma çubuğu çıkarmasın */}
      <main ref={mainRef} className="relative min-w-0 pb-[calc(64px+env(safe-area-inset-bottom))] text-foreground md:flex-1 md:overflow-auto md:pb-0 md:[scrollbar-gutter:stable]">
        <StatusBar now={now} />
        <Outlet />
      </main>

      <AskPanel />
      {order?.at === pathname && <OrderDialog side={order.side} symbol={order.symbol} onClose={() => setOrder(null)} />}

      {/* Mobil alt navigasyon — ana 5 sayfa + ikincil öğeler için menü */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-border bg-card backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden">
        {[...generalNav, ...marketNav].map((item) => (
          <TabItem key={item.to} to={item.to} label={item.short} icon={item.icon} end={item.end} />
        ))}
        <button
          onClick={() => setMenuOpen(true)}
          aria-label={t('nav.menu')}
          className={cn('relative flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 px-0.5', inMenu ? 'text-primary' : 'text-muted-foreground')}
        >
          <Menu className="h-[22px] w-[22px] shrink-0" />
          <span className={cn('w-full truncate text-center text-micro', inMenu && 'font-semibold')}>{t('nav.menu')}</span>
          {inMenu && <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />}
        </button>
      </nav>

      {/* Mobil menü — dil, kullanıcı, çıkış (masaüstünde kenar çubuğunun alt bloğu) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-veil md:hidden" onClick={() => setMenuOpen(false)}>
          <div
            className="modal-in absolute inset-x-0 bottom-0 flex flex-col gap-0.5 rounded-t-sheet border-t border-border bg-popover p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-input" aria-hidden="true" />
            <div className="flex items-center justify-between px-2 pb-1">
              <div className="truncate text-ui font-semibold text-foreground">{APP_NAME}</div>
              <button
                onClick={() => setMenuOpen(false)}
                aria-label={t('nav.menuClose')}
                className="-mr-2 grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-0.5" onClick={() => setMenuOpen(false)}>
              <NavItem {...walletItem} className="h-11" />
              <NavItem {...watchItem} className="h-11" />
              <NavItem {...simItem} className="h-11" />
              <NavItem {...trackItem} className="h-11" />
              {settingsItem}
            </div>
          </div>
        </div>
      )}
    </div>
    </OrderContext.Provider>
    </AskContext.Provider>
  )
}
