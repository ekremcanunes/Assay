import { ArrowLeft, MessageCircle } from 'lucide-react'
import { useAskPanel } from '@/contexts/AskContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { cn } from '@/lib/utils'

// Her sayfanın iskeleti: tuvale yapışık başlık çubuğu + padding'li gövde.
// Layout main'e padding vermez; onu buradan yönetiyoruz ki başlık kenara yapışabilsin.
// back: { label, onClick } — başlığın solunda geri oku. İçerik 1536px'te durur; geniş ekranda ortalanır.
export function Page({ title, meta, actions, tabs, back, children }) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 px-4 pt-4 backdrop-blur md:px-8 md:pt-5">
        <div className={cn('mx-auto flex max-w-screen-2xl items-end gap-1 md:flex-wrap md:gap-3 md:pb-4', tabs ? 'pb-1' : 'pb-3')}>
          {back && (
            <button
              type="button"
              onClick={back.onClick}
              aria-label={back.label}
              // Düğme 44px, başlık satırı 30px (md+ 37px): eksi pay düğmenin satırı uzatmasını önler, ok başlıkla ortalanır
              className="press -my-[7px] -ml-2 grid h-11 w-11 shrink-0 place-items-center self-start rounded-lg text-foreground hover:bg-secondary md:-my-1"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-head font-bold text-foreground md:truncate md:text-title">{title}</h1>
            {meta && <div className="mt-1.5 text-ui text-muted-foreground">{meta}</div>}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 md:gap-2">
            {actions}
            <AskToggle />
          </div>
        </div>
        {/* Sekmeler dar ekranda taşarsa yatay kaydırılır — sayfa gövdesi kaymaz. "!": index.css'teki genel çubuk kuralını ezer */}
        {tabs && <div className="mx-auto flex max-w-screen-2xl gap-5 overflow-x-auto overflow-y-hidden [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden">{tabs}</div>}
      </header>
      <div className="px-4 py-4 md:px-8 md:py-6"><div className="mx-auto max-w-screen-2xl">{children}</div></div>
    </>
  )
}

// "Sor" panelini açar ve kapatır; her sayfanın başlığında en sağdadır. Telefonda yalnız ikon.
function AskToggle() {
  const { t } = useLanguage()
  const ask = useAskPanel()
  if (!ask) return null
  return (
    <GhostAction className="min-w-11 justify-center" onClick={ask.toggle} aria-expanded={ask.open} aria-controls={ask.open ? 'ask-panel' : undefined} aria-label={t('ask.title')}>
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">{t('ask.open')}</span>
    </GhostAction>
  )
}

// Başlık çubuğundaki sekme — altı çizgili, aktifte kobalt
export function PageTab({ active, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        '-mb-px inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 text-ui md:min-h-0 md:pb-2.5',
        active
          ? 'border-primary font-semibold text-foreground'
          : 'border-transparent text-muted-foreground hover:text-foreground'
      )}
      {...props}
    >
      {children}
    </button>
  )
}

// Birincil aksiyon — kobalt dolgu
export function PrimaryAction({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'press inline-flex h-11 items-center gap-1.5 rounded-[10px] bg-primary px-3.5 md:h-9 text-ui font-semibold text-primary-foreground hover:opacity-90',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

// İkincil aksiyon — beyaz yüzey + hairline
export function GhostAction({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'press inline-flex h-11 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-ui font-semibold md:h-9 text-foreground hover:bg-secondary',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
