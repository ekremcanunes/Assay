import { useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useCompareHistories } from '@/hooks/queries'
import LineChart from '@/components/LineChart'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { QUICK_WITH_INDEX } from '@/lib/instrument'
import { inUnitOf } from '@/lib/relative'
import { cn } from '@/lib/utils'
import { num, pct, pctCls } from './marketFormat'

// QUICK_WITH_INDEX sırası: BIST 100, gram altın, USD
const [INDEX, GOLD, USD] = QUICK_WITH_INDEX
const SOURCES = [INDEX, USD, GOLD]
const format = (v) => num(v, 0)

// "Neye göre?": BIST 100'ün son 5 yılı üç birimle — lira, dolar, gram altın. Aynı endeks, farklı ölçü.
export default function RelativeSection() {
  const { t, lang } = useLanguage()
  const [hover, setHover] = useState(null)
  const { histories, loading } = useCompareHistories(SOURCES, '5y')
  const series = useMemo(() => {
    const [index, usd, gold] = histories.map((h) => h?.candles ?? [])
    return [
      { key: 'try', color: '--cat-index', points: inUnitOf(index, null) },
      { key: 'usd', color: '--cat-fx', points: inUnitOf(index, usd, 4) },
      { key: 'gold', color: '--cat-gold', points: inUnitOf(index, gold) },
    ]
  }, [histories])
  const start = series[0].points[0]?.time
  const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <Section title={t('rel.title')} meta="BIST 100" bodyClassName="px-4 pb-4">
      {loading ? <Skeleton className="h-80 w-full" /> : !start ? (
        <p className="text-ui text-muted-foreground">{t('chart.noData')}</p>
      ) : (
        <>
          <p className="tabular text-ui text-muted-foreground">{hover ? day(hover.time) : t('compare.since').replace('{date}', day(start)).replace('{amount}', '100')}</p>
          <ul className="mt-3 max-w-md space-y-2">
            {series.map((s) => {
              const value = hover?.values[s.key] ?? s.points.at(-1)?.value
              return (
                <li key={s.key} className="flex items-center gap-2 text-ui">
                  <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `hsl(var(${s.color}))` }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 font-semibold text-foreground">{t(`rel.${s.key}`)}</span>
                  {value != null && <span className={cn('tabular font-semibold', pctCls(value - 100))}>{pct(value - 100)}</span>}
                </li>
              )
            })}
          </ul>
          <div className="mt-3"><LineChart series={series} format={format} onHover={setHover} height={280} label={t('rel.title')} /></div>
          <p className="mt-3 text-micro text-muted-foreground">{t('rel.note')}</p>
        </>
      )}
    </Section>
  )
}
