import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChartColumn } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { cn } from '@/lib/utils'
import { compact, num, pct, pctCls } from './marketFormat'

const COUNT = 5

const LISTS = [
  { key: 'up', label: 'market.gainers', short: 'market.rising', Icon: ArrowUpRight, tone: 'text-up', bar: 'bg-up',
    of: (s) => s.changePercent, keep: (v) => v > 0, sort: (a, b) => b - a, show: pct },
  { key: 'down', label: 'market.losers', short: 'market.falling', Icon: ArrowDownRight, tone: 'text-down', bar: 'bg-down',
    of: (s) => s.changePercent, keep: (v) => v < 0, sort: (a, b) => a - b, show: pct },
  // Hacim TL tutarıyla sıralanır: adet, ucuz hisseyi olduğundan büyük gösterir.
  { key: 'volume', label: 'hl.turnover', short: 'market.volume', Icon: ChartColumn, tone: 'text-muted-foreground', bar: 'bg-muted-foreground/50',
    of: (s) => (s.volume != null ? s.volume * s.price : null), keep: (v) => v > 0, sort: (a, b) => b - a, show: (v) => `${compact(v)} ₺` },
]

// Öne çıkanlar: seçili endeksin ilk 5'leri. Çubuk, listenin birincisine göre uzunluktur.
// xl+ üç sütun; daha darda segmentle tek liste.
export default function Highlights({ stocks, indexLabel, isSelected, onOpen }) {
  const { t } = useLanguage()
  const [active, setActive] = useState('up')
  const lists = useMemo(() => LISTS.map((l) => ({
    ...l,
    rows: stocks.map((s) => ({ s, v: l.of(s) })).filter((r) => r.v != null && l.keep(r.v))
      .sort((a, b) => l.sort(a.v, b.v)).slice(0, COUNT),
  })), [stocks])

  return (
    <Section title={t('market.highlights')} meta={`${indexLabel} · ${t('change.period.1d')}`}>
      <Segment
        className="mx-4 mb-2 xl:hidden"
        label={t('market.highlights')}
        options={LISTS.map((l) => [l.key, t(l.short)])}
        value={active}
        onChange={setActive}
      />
      <div className="grid px-2 pb-3 xl:grid-cols-3 xl:divide-x xl:divide-border">
        {lists.map((l) => (
          <div key={l.key} className={cn('min-w-0 px-1 xl:block xl:px-2', active !== l.key && 'hidden')}>
            <div className="hidden items-center gap-1.5 px-2 pb-1 xl:flex">
              <l.Icon className={cn('h-4 w-4 shrink-0', l.tone)} aria-hidden="true" />
              <h3 className="label truncate text-muted-foreground">{t(l.label)}</h3>
            </div>
            {l.rows.length === 0 && <p className="px-2 py-4 text-ui text-muted-foreground">{t('hl.none')}</p>}
            <ol>
              {l.rows.map(({ s, v }) => (
                <li key={s.symbol}>
                  <button
                    type="button"
                    onClick={() => onOpen(s)}
                    className={cn('press block min-h-12 w-full rounded-lg px-2 py-2 text-left hover:bg-secondary', isSelected(s) && 'bg-primary/5')}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-ui font-bold text-foreground">{s.symbol}</span>
                      <span className={cn('tabular shrink-0 text-ui font-semibold', l.key === 'volume' ? 'text-foreground' : pctCls(v))}>{l.show(v)}</span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
                        <span className={cn('block h-full rounded-full', l.bar)} style={{ width: `${Math.max(4, (v / l.rows[0].v) * 100)}%` }} />
                      </span>
                      <span className="tabular shrink-0 text-micro text-muted-foreground">{num(s.price)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Section>
  )
}
