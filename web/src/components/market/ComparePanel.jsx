import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useCompareHistories } from '@/hooks/queries'
import InstrumentPicker from '@/components/InstrumentPicker'
import LineChart from '@/components/LineChart'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { Skeleton } from '@/components/ui/skeleton'
import { QUICK_WITH_INDEX, keyOf, labelOf, parseKey } from '@/lib/instrument'
import { rebase } from '@/lib/compare'
import { cn } from '@/lib/utils'
import RelativeSection from './RelativeSection'
import { num, pct, pctCls } from './marketFormat'

// Seri rengi yerine göredir ve yalnız ayırt eder (GoldFxPanel'deki gibi). Çıkarılan serinin yeri boş kalır:
// kalanların rengi değişmez.
const COLORS = ['--cat-stock', '--cat-gold', '--cat-cash', '--cat-index']
const DEFAULT = 'BIST:XU100,:XAU,:USD'
const RANGES = ['1mo', '3mo', '1y', '5y']
const format = (v) => num(v, 0)

// Piyasa · Karşılaştır: 2–4 varlık aynı günden 100 ile başlar. Seçim adreste (?s=BIST:THYAO,:XAU).
export default function ComparePanel() {
  const { t, lang } = useLanguage()
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState('1y')
  const [hover, setHover] = useState(null)

  const raw = params.get('s') ?? DEFAULT
  const slots = useMemo(() => {
    const parsed = raw.split(',').slice(0, COLORS.length).map(parseKey)
    return COLORS.map((_, i) => parsed[i] ?? null)
  }, [raw])
  const picked = useMemo(() => slots.map((item, slot) => item && { ...item, slot, key: keyOf(item) }).filter(Boolean), [slots])
  const save = (next) => setParams({ tab: 'compare', s: next.map((i) => (i ? keyOf(i) : '')).join(',') }, { replace: true })
  const full = picked.length === COLORS.length

  const toggle = (instrument) => {
    const at = slots.findIndex((s) => s && keyOf(s) === keyOf(instrument))
    if (at >= 0) return save(slots.with(at, null))
    const free = slots.indexOf(null)
    if (free >= 0) save(slots.with(free, instrument))
  }

  const { histories, loading } = useCompareHistories(picked, range)
  const series = useMemo(() => {
    const points = rebase(histories.map((h) => ({ candles: h?.candles ?? [] })))
    return picked.map((p, i) => ({ key: p.key, color: COLORS[p.slot], points: points[i] ?? [] }))
  }, [histories, picked])
  const start = series.find((s) => s.points.length)?.points[0].time
  const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-4">
      <Section title={t('compare.pick')} meta={t('compare.count').replace('{n}', picked.length).replace('{max}', COLORS.length)} bodyClassName="px-4 pb-4">
        <InstrumentPicker quick={QUICK_WITH_INDEX} selected={picked.map((p) => p.key)} onPick={toggle} />
        {full && <p className="mt-2 text-ui text-muted-foreground">{t('compare.full')}</p>}
      </Section>

      <Section title={t('compare.title')} bodyClassName="px-4 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="tabular text-ui text-muted-foreground">
            {hover ? day(hover.time) : start ? t('compare.since').replace('{date}', day(start)) : ' '}
          </p>
          <Segment label={t('compare.range')} options={RANGES.map((r) => [r, t(`change.period.${r}`)])} value={range} onChange={setRange} />
        </div>

        {picked.length === 0 ? (
          <p className="py-16 text-center text-ui text-muted-foreground">{t('compare.empty')}</p>
        ) : (
          <>
            {/* Lejant: ad, imlecin altındaki (yoksa son) değer ve değişim */}
            <ul className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2 2xl:grid-cols-4">
              {picked.map((p, i) => {
                const last = hover?.values[p.key] ?? series[i].points.at(-1)?.value
                return (
                  <li key={p.key} className="flex min-h-11 items-center gap-2">
                    <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `hsl(var(${COLORS[p.slot]}))` }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-ui font-semibold text-foreground">{labelOf(p, t)}</span>
                    {last != null ? (
                      <>
                        <span className="tabular text-ui text-foreground">{num(last, 1)}</span>
                        <span className={cn('tabular text-ui font-semibold', pctCls(last - 100))}>{pct(last - 100)}</span>
                      </>
                    ) : !loading && <span className="text-micro text-muted-foreground">{t('chart.noData')}</span>}
                    <button
                      type="button"
                      onClick={() => toggle(p)}
                      aria-label={t('compare.remove').replace('{name}', labelOf(p, t))}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground md:h-9 md:w-9"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3">
              {loading ? <Skeleton className="h-80 w-full" /> : <LineChart series={series} format={format} onHover={setHover} label={t('compare.title')} />}
            </div>
            <p className="mt-3 text-micro text-muted-foreground">{t('compare.note')}</p>
          </>
        )}
      </Section>

      <RelativeSection />
    </div>
  )
}
