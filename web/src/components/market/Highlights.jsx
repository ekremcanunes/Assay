import { useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { cn } from '@/lib/utils'
import { LISTS, rowsOf } from './highlightLists'
import { formatMoney, pctCls } from '@/lib/format'

const COUNT = 5

// Öne çıkanlar: seçili endeksin ilk 5'leri. Çubuk, listenin birincisine göre uzunluktur.
// xl+ üç sütun; daha darda segmentle tek liste.
export default function Highlights({ stocks, indexLabel, isSelected, onOpen }) {
  const { t } = useLanguage()
  const [active, setActive] = useState('up')
  const lists = useMemo(() => LISTS.map((l) => ({
    ...l,
    rows: rowsOf(l, stocks, COUNT),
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
                      <span className="tabular shrink-0 text-micro text-muted-foreground">{formatMoney(s.price)}</span>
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
