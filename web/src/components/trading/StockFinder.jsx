import { useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useMarketOverview, useWatchlist } from '@/hooks/queries'
import InstrumentPicker from '@/components/InstrumentPicker'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { LISTS, rowsOf } from '@/components/market/highlightLists'
import { formatMoney, formatPct, pctCls } from '@/lib/format'
import { Skeleton } from '@/components/ui/skeleton'
import { SymbolBadge } from '@/components/SymbolBadge'
import { cn } from '@/lib/utils'

const COUNT = 10

// "Hisse bul": arama, izlenen BIST hisseleri ve BIST 30'un öne çıkanları. Seçilen hisse emir penceresinde açılır (onPick).
export default function StockFinder({ onPick }) {
  const { t } = useLanguage()
  const watch = useWatchlist()
  const market = useMarketOverview()
  const watched = (watch.data ?? []).filter((w) => w.assetType === 'Stock' && w.market === 'BIST')
  const [chosen, setChosen] = useState(null)
  // Kullanıcı seçmediyse izleme listesi açılır; liste boşsa yükselenler
  const tab = chosen ?? (watch.isLoading || watched.length > 0 ? 'watch' : 'up')

  const list = LISTS.find((l) => l.key === tab)
  const source = list ? market : watch
  const rows = list
    ? rowsOf(list, market.data?.stocks ?? [], COUNT).map(({ s, v }) => ({ ...s, note: tab === 'volume' ? list.show(v) : null }))
    : watched

  return (
    <Section title={t('trade.find')} bodyClassName="px-4 pb-4">
      <InstrumentPicker quick={[]} markets={['BIST']} onPick={(i) => onPick(i.symbol)} />
      <Segment
        className="mt-3 [&>button]:px-2"
        label={t('trade.find')}
        value={tab}
        onChange={setChosen}
        options={[['watch', t('watch.tab')], ...LISTS.map((l) => [l.key, t(l.short)])]}
      />
      {/* Sekme değişince alttaki kart zıplamasın diye yükseklik sabit */}
      <div className="scroll-quiet -mx-2 mt-2 h-[28rem] overflow-y-auto">
        {source.isLoading ? (
          <div className="space-y-2 px-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <p className="px-2 py-4 text-ui text-muted-foreground">{t(source.isError ? (list ? 'trade.loadError' : 'watch.error') : list ? 'hl.none' : 'trade.browseEmpty')}</p>
        ) : (
          <ul>
            {rows.map((s) => (
              <li key={s.symbol}>
                <button type="button" onClick={() => onPick(s.symbol)} className="press flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-secondary">
                  <SymbolBadge symbol={s.symbol} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-foreground">{s.symbol}</span>
                    <span className="block truncate text-micro text-foreground">{s.name}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="tabular block text-body font-semibold text-foreground">{formatMoney(s.price)}</span>
                    <span className="tabular block text-micro text-muted-foreground">
                      {s.note && `${s.note} · `}<span className={cn('font-semibold', pctCls(s.changePercent))}>{formatPct(s.changePercent)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {list && <p className="mt-2 text-micro text-muted-foreground">{t('trade.browseNote')}</p>}
    </Section>
  )
}
