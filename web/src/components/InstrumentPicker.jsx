import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useSymbolSearch } from '@/hooks/queries'
import { Tooltip } from '@/components/ui/tooltip'
import { catOf } from '@/lib/assetColors'
import { keyOf, labelOf } from '@/lib/instrument'
import { cn } from '@/lib/utils'

// Enstrüman seçici: hazır haplar (quick) + hisse araması. markets: aramada kabul edilen borsalar.
// selected: seçili anahtarlar (keyOf); seçili hap tekrar tıklanınca da onPick çağrılır, ne olacağına ekran karar verir.
export default function InstrumentPicker({ quick, selected = [], markets = ['BIST', 'US'], onPick }) {
  const { t } = useLanguage()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(id)
  }, [query])
  const active = debounced.length >= 2 && debounced === query.trim()
  const { data = [], isFetching, isError } = useSymbolSearch(active ? debounced : null)
  const results = active ? data.filter((r) => markets.includes(r.market)).slice(0, 6) : []

  const pick = (instrument) => {
    setQuery('')
    onPick(instrument)
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => {
          const on = selected.includes(keyOf(q))
          return (
            <button
              key={keyOf(q)}
              type="button"
              aria-pressed={on}
              onClick={() => pick(q)}
              className={cn('press h-11 rounded-full border px-4 text-ui md:h-9',
                on ? 'border-primary/30 bg-primary/10 font-semibold text-primary' : 'border-border bg-card text-foreground hover:bg-secondary')}
            >
              {labelOf(q, t)}
            </button>
          )
        })}
      </div>
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('pick.search')}
          aria-label={t('pick.search')}
          autoComplete="off"
          inputMode="search"
          className="h-12 w-full rounded-[10px] border border-border bg-card pl-9 pr-3 text-body text-foreground placeholder:text-muted-foreground hover:border-input focus:border-primary focus:outline-none"
        />
      </div>
      {active && (
        <div className="mt-2">
          {results.map((r) => (
            <button
              key={`${r.market}:${r.symbol}`}
              type="button"
              onClick={() => pick({ assetType: 'Stock', market: r.market, symbol: r.symbol, name: r.name })}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-ui hover:bg-secondary"
            >
              <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg text-micro font-bold', catOf('Stock').tint, catOf('Stock').text)}>{r.symbol.slice(0, 2)}</span>
              <span className="font-semibold text-foreground">{r.symbol}</span>
              <Tooltip content={r.name}>
                <span className="min-w-0 flex-1 truncate text-foreground">{r.name}</span>
              </Tooltip>
              <span className="text-micro text-muted-foreground">{r.exchange}</span>
            </button>
          ))}
          {results.length === 0 && (
            <p className="px-2 py-2 text-ui text-muted-foreground">{t(isFetching ? 'common.loading' : isError ? 'pick.error' : 'pick.none')}</p>
          )}
        </div>
      )}
    </div>
  )
}
