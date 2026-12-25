import { useState } from 'react'
import { LayoutList } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useMarketOverview, useWatchlist } from '@/hooks/queries'
import { Segment } from '@/components/Segment'
import { LISTS, rowsOf } from '@/components/market/highlightLists'
import { num, pct, pctCls } from '@/components/market/marketFormat'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Skeleton } from '@/components/ui/skeleton'
import { catOf } from '@/lib/assetColors'
import { cn } from '@/lib/utils'

const COUNT = 10

// Emir formundaki "Hisselere göz at": izlenen BIST hisseleri ve BIST 30'un öne çıkanları pencerede.
// Satıra basınca hisse forma geçer ve pencere kapanır.
export default function StockBrowser({ onPick }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" variant="outline" className="mt-2 h-11 w-full md:h-9" onClick={() => setOpen(true)}>
        <LayoutList className="h-4 w-4" aria-hidden="true" />
        {t('trade.browse')}
      </Button>
      {open && <BrowserModal onClose={() => setOpen(false)} onPick={(symbol) => { setOpen(false); onPick(symbol) }} />}
    </>
  )
}

function BrowserModal({ onClose, onPick }) {
  const { t } = useLanguage()
  const watch = useWatchlist()
  const market = useMarketOverview()
  const [tab, setTab] = useState('watch')
  const cat = catOf('Stock')

  const list = LISTS.find((l) => l.key === tab)
  const source = list ? market : watch
  const rows = list
    ? rowsOf(list, market.data?.stocks ?? [], COUNT).map(({ s, v }) => ({ ...s, note: tab === 'volume' ? list.show(v) : null }))
    : (watch.data ?? []).filter((w) => w.assetType === 'Stock' && w.market === 'BIST')

  return (
    <Modal open onClose={onClose} title={t('trade.browse')} maxWidth="max-w-lg">
      <Segment
        className="[&>button]:px-2"
        label={t('trade.browse')}
        value={tab}
        onChange={setTab}
        options={[['watch', t('watch.tab')], ...LISTS.map((l) => [l.key, t(l.short)])]}
      />
      {/* Sekme değişince pencere zıplamasın diye yükseklik sabit */}
      <div className="scroll-quiet -mx-2 mt-3 h-[50dvh] overflow-y-auto overscroll-contain">
        {source.isLoading ? (
          <div className="space-y-2 px-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <p className="px-2 py-4 text-ui text-muted-foreground">{t(source.isError ? (list ? 'trade.loadError' : 'watch.error') : list ? 'hl.none' : 'trade.browseEmpty')}</p>
        ) : (
          <ul>
            {rows.map((s) => (
              <li key={s.symbol}>
                <button type="button" onClick={() => onPick(s.symbol)} className="press flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-secondary">
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ui font-bold', cat.tint, cat.text)}>{s.symbol.slice(0, 2)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-foreground">{s.symbol}</span>
                    <span className="block truncate text-micro text-foreground">{s.name}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="tabular block text-body font-semibold text-foreground">{s.price != null ? `${num(s.price)} ₺` : '—'}</span>
                    <span className="tabular block text-micro text-muted-foreground">
                      {s.note && `${s.note} · `}<span className={cn('font-semibold', pctCls(s.changePercent))}>{pct(s.changePercent)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {list && <p className="mt-3 text-micro text-muted-foreground">{t('trade.browseNote')}</p>}
    </Modal>
  )
}
