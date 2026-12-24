import { useEffect, useId, useRef, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useSymbolSearch, useWatchlist } from '@/hooks/queries'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { Tooltip } from '@/components/ui/tooltip'
import { catOf } from '@/lib/assetColors'
import { keyOf, labelOf, matchQuick, parseKey } from '@/lib/instrument'
import { cn } from '@/lib/utils'

const MAX_ROWS = 6
const stockOf = ({ market, symbol, name, exchange }) => ({ assetType: 'Stock', market, symbol, name, exchange })

// Enstrüman seçici: haplar + tek arama. Arama hazır varlıkları (altın, döviz, endeks) ve hisseleri birlikte bulur;
// boş alana tıklanınca izlenen hisseler önerilir. markets: kabul edilen borsalar.
// Hap sırası: hazırlar (quick), sonra bu ekranda aranıp seçilen son 2 hisse ve seçili diğer hisseler.
// selected: seçili anahtarlar (keyOf); seçili hap tekrar tıklanınca da onPick çağrılır, ne olacağına ekran karar verir.
export default function InstrumentPicker({ quick, selected = [], markets = ['BIST', 'US'], onPick }) {
  const { t } = useLanguage()
  const listId = useId()
  const anchorRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const [recent, setRecent] = useState([])
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(id)
  }, [query])

  const text = query.trim()
  const searching = text.length >= 2
  const settled = debounced === text
  const { data: found = [], isFetching, isError } = useSymbolSearch(searching && settled ? debounced : null)
  const { data: watched = [] } = useWatchlist({ enabled: open, refetchOnMount: false })

  const options = searching
    ? [...matchQuick(quick, text), ...(settled ? found : []).filter((r) => markets.includes(r.market)).slice(0, MAX_ROWS).map(stockOf)]
    : text ? [] : watched.filter((w) => w.assetType === 'Stock' && markets.includes(w.market) && !selected.includes(keyOf(w))).slice(0, MAX_ROWS).map(stockOf)
  const shown = open && (searching || options.length > 0)

  const quickKeys = quick.map(keyOf)
  const recentKeys = recent.map(keyOf)
  const others = selected.filter((k) => !quickKeys.includes(k) && !recentKeys.includes(k)).map(parseKey).filter(Boolean)

  const choose = (instrument) => {
    setQuery('')
    setOpen(false)
    if (!quickKeys.includes(keyOf(instrument))) {
      setRecent((r) => [instrument, ...r.filter((i) => keyOf(i) !== keyOf(instrument))].slice(0, 2))
    }
    onPick(instrument)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault() // form içindeyken (alarm) göndermesin
      if (shown && options[cursor]) choose(options[cursor])
    } else if (e.key === 'Escape' && shown) {
      e.stopPropagation() // yalnız liste kapansın, altındaki pencere açık kalsın
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!shown) return setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      if (options.length) setCursor((c) => (c + step + options.length) % options.length)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {[...quick, ...recent, ...others].map((q) => {
          const on = selected.includes(keyOf(q))
          return (
            <button
              key={keyOf(q)}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(q)}
              className={cn('press h-11 rounded-full border px-4 text-ui md:h-9',
                on ? 'border-primary/30 bg-primary/10 font-semibold text-primary' : 'border-border bg-card text-foreground hover:bg-secondary')}
            >
              {labelOf(q, t)}
            </button>
          )
        })}
      </div>
      <Popover open={shown} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div ref={anchorRef} className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setCursor(0); setOpen(true) }}
              onClick={() => { setCursor(0); setOpen(true) }}
              onKeyDown={onKeyDown}
              placeholder={t('pick.search')}
              aria-label={t('pick.search')}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={shown}
              aria-controls={listId}
              aria-activedescendant={shown && options[cursor] ? `${listId}-${cursor}` : undefined}
              autoComplete="off"
              inputMode="search"
              className="h-12 w-full rounded-[10px] border border-border bg-card pl-9 pr-3 text-body text-foreground placeholder:text-muted-foreground hover:border-input focus:border-primary focus:outline-none"
            />
          </div>
        </PopoverAnchor>
        <PopoverContent
          id={listId}
          role="listbox"
          aria-label={t('pick.search')}
          // Odak alanda kalır; alana tekrar tıklamak listeyi kapatmaz. Escape'i alan yönetir.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onInteractOutside={(e) => { if (anchorRef.current?.contains(e.target)) e.preventDefault() }}
          onMouseDown={(e) => e.preventDefault()}
          className="scroll-quiet max-h-72 w-[var(--radix-popover-trigger-width)] overflow-y-auto border-border p-1 shadow-float"
        >
          {!searching && <p className="label px-2 pb-1 pt-2 text-muted-foreground">{t('pick.watched')}</p>}
          {options.map((o, i) => {
            const cat = catOf(o.assetType)
            const label = labelOf(o, t)
            return (
              <div
                key={keyOf(o)}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected.includes(keyOf(o))}
                onMouseMove={() => setCursor(i)}
                onClick={() => choose(o)}
                className={cn('flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-ui', i === cursor && 'bg-secondary')}
              >
                <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg text-micro font-bold', cat.tint, cat.text)}>
                  {(o.assetType === 'Gold' ? 'AU' : o.symbol).slice(0, 2)}
                </span>
                <span className="shrink-0 font-semibold text-foreground">{label}</span>
                {o.name && (
                  <Tooltip content={o.name}>
                    <span className="min-w-0 flex-1 truncate text-foreground">{o.name}</span>
                  </Tooltip>
                )}
                <span className="ml-auto flex shrink-0 items-center gap-2 text-micro text-muted-foreground">
                  {o.assetType === 'Stock' && (o.exchange ?? o.market)}
                  {selected.includes(keyOf(o)) && <Check className="h-4 w-4 text-foreground" aria-hidden="true" />}
                </span>
              </div>
            )
          })}
          {searching && options.length === 0 && (
            <p className="px-2 py-3 text-ui text-muted-foreground">{t(!settled || isFetching ? 'common.loading' : isError ? 'pick.error' : 'pick.none')}</p>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}
