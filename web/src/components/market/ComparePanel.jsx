import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useCompareHistories } from '@/hooks/queries'
import InstrumentPicker from '@/components/InstrumentPicker'
import LineChart from '@/components/LineChart'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { MoneyInput } from '@/components/ui/money-input'
import { Skeleton } from '@/components/ui/skeleton'
import { QUICK_WITH_INDEX, currencyOf, currencySign, keyOf, labelOf, parseKey } from '@/lib/instrument'
import { rebase } from '@/lib/compare'
import { cn } from '@/lib/utils'
import RelativeSection from './RelativeSection'
import { num, pct, pctCls } from './marketFormat'

// Seri rengi yerine göredir ve yalnız ayırt eder (GoldFxPanel'deki gibi). Çıkarılan serinin yeri boş kalır:
// kalanların rengi değişmez.
const COLORS = ['--cat-stock', '--cat-gold', '--cat-cash', '--cat-index']
const DEFAULT = 'BIST:XU100,:XAU,:USD'
const RANGES = ['1mo', '3mo', '1y', '5y']
const DEFAULT_AMOUNT = 100

// Piyasa · Karşılaştır: 2–4 varlık aynı gün aynı tutarla başlar (varsayılan 100). Seçim adreste (?s=BIST:THYAO,:XAU).
// Hepsi aynı para birimindeyse tutar para olarak yazılır (₺ ya da $); lira ve dolar karışıksa "birim" yazılır.
export default function ComparePanel() {
  const { t, lang } = useLanguage()
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState('1y')
  const [hover, setHover] = useState(null)
  const [amountText, setAmountText] = useState(String(DEFAULT_AMOUNT))
  const amount = Number(amountText) > 0 ? Number(amountText) : DEFAULT_AMOUNT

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
    return picked.map((p, i) => ({ key: p.key, color: COLORS[p.slot], points: (points[i] ?? []).map((pt) => ({ time: pt.time, value: (pt.value * amount) / 100 })) }))
  }, [histories, picked, amount])
  const start = series.find((s) => s.points.length)?.points[0].time
  const currencies = new Set(picked.map(currencyOf))
  const mixed = currencies.size > 1
  const currency = mixed ? null : [...currencies][0] ?? 'TRY'
  const money = (v, d) => (currency ? `${num(v, d)} ${currencySign(currency)}` : num(v, d))
  const amountLabel = money(amount, Number.isInteger(amount) ? 0 : 2)
  const title = t('compare.title').replace('{amount}', mixed ? t('compare.units').replace('{n}', amountLabel) : amountLabel)
  const axisDigits = amount < DEFAULT_AMOUNT ? 2 : 0
  const format = useCallback((v) => num(v, axisDigits), [axisDigits])
  const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-4">
      <Section title={t('compare.pick')} meta={t('compare.count').replace('{n}', picked.length).replace('{max}', COLORS.length)} bodyClassName="px-4 pb-4">
        <InstrumentPicker quick={QUICK_WITH_INDEX} selected={picked.map((p) => p.key)} onPick={toggle} />
        {full && <p className="mt-2 text-ui text-muted-foreground">{t('compare.full')}</p>}
      </Section>

      <Section title={title} bodyClassName="px-4 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-40">
            <label htmlFor="compare-amount" className="label mb-2 block text-muted-foreground">{t('compare.amount')}</label>
            <MoneyInput
              id="compare-amount"
              currency={currency}
              value={amountText}
              onChange={(v) => { setAmountText(v); setHover(null) }}
              placeholder={String(DEFAULT_AMOUNT)}
              maxLength={9}
            />
          </div>
          <Segment label={t('compare.range')} options={RANGES.map((r) => [r, t(`change.period.${r}`)])} value={range} onChange={setRange} />
        </div>

        {picked.length === 0 ? (
          <p className="py-16 text-center text-ui text-muted-foreground">{t('compare.empty')}</p>
        ) : (
          <>
            <p className="tabular mt-4 text-ui text-muted-foreground">
              {hover ? day(hover.time) : start ? t('compare.since').replace('{date}', day(start)).replace('{amount}', amountLabel) : ' '}
            </p>
            {/* Lejant alt alta: ad, imlecin altındaki (yoksa son) değer ve değişim. Dar tutulur ki değer adından uzaklaşmasın */}
            <ul className="mt-1 max-w-md">
              {picked.map((p, i) => {
                const last = hover?.values[p.key] ?? series[i].points.at(-1)?.value
                return (
                  <li key={p.key} className="flex min-h-11 items-center gap-2">
                    <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `hsl(var(${COLORS[p.slot]}))` }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-ui font-semibold text-foreground">{labelOf(p, t)}</span>
                    {last != null ? (
                      <>
                        <span className="tabular text-ui text-foreground">{money(last)}</span>
                        <span className={cn('tabular w-20 text-right text-ui font-semibold', pctCls(last - amount))}>{pct((last / amount - 1) * 100)}</span>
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
              {loading ? <Skeleton className="h-80 w-full" /> : <LineChart series={series} format={format} onHover={setHover} label={title} />}
            </div>
            <p className="mt-3 text-micro text-muted-foreground">{t('compare.note')}{mixed && ` ${t('compare.noteMixed')}`}</p>
          </>
        )}
      </Section>

      <RelativeSection />
    </div>
  )
}
