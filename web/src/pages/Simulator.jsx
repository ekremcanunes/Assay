import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Info } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useMonthlyCloses } from '@/hooks/queries'
import { Page } from '@/components/Page'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import InstrumentPicker from '@/components/InstrumentPicker'
import LineChart from '@/components/LineChart'
import MonthlyReturns from '@/components/market/MonthlyReturns'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { num, pct, pctCls } from '@/components/market/marketFormat'
import { QUICK_WITH_INDEX, keyOf, labelOf, parseKey, unitOf } from '@/lib/instrument'
import { compactMoney } from '@/lib/format'
import { simulate } from '@/lib/monthly'
import { cn } from '@/lib/utils'

const YEARS = [1, 3, 5, 9]
const AMOUNTS = ['1000', '2000', '5000', '10000']
// Değer serisi varlığın kategori rengiyle çizilir (RN-13)
const COLOR = { Gold: '--cat-gold', Currency: '--cat-fx', Stock: '--cat-stock' }
const tl = (v) => `${num(v, 0)} ₺`

// Düzenli yatırım simülatörü (/simulator): "her ay şu kadar alsaydım bugün ne olurdu?"
// Hesap ay sonu kapanışlarıyla tarayıcıda yapılır; tutar ve süre değişince istek gitmez.
// ABD hissesi yok: dolar fiyatını aylık kurla TL'ye çevirmek gerekir, seride kur bulunmaz.
export default function Simulator() {
  const { t, lang } = useLanguage()
  const [params, setParams] = useSearchParams()
  const [amount, setAmount] = useState('2000')
  const [years, setYears] = useState(3)
  const [hover, setHover] = useState(null)

  const parsed = parseKey(params.get('s'))
  const item = parsed && parsed.market !== 'US' ? parsed : parseKey(':XAU')
  const label = labelOf(item, t)
  const color = item.symbol === 'XU100' ? '--cat-index' : COLOR[item.assetType]
  const { data, isLoading } = useMonthlyCloses(item.market, item.symbol, item.assetType)
  const result = useMemo(() => simulate(data?.months ?? [], Number(amount), years), [data, amount, years])
  const series = useMemo(() => {
    if (!result) return []
    const line = (key) => result.points.map((p) => ({ time: `${p.month}-01`, value: p[key] }))
    return [
      { key: 'value', color, area: true, points: line('value') },
      { key: 'invested', color: '--muted-foreground', dashed: true, points: line('invested') },
    ]
  }, [result, color])
  const shown = hover?.values.value != null ? hover.values : result
  const unit = unitOf(item, t)
  // Küçük miktarlar (ör. endeks) iki hanede 0,00 görünür; onlarda dört hane yazılır
  const qty = (v) => num(v, result.purchases.some((p) => p.bought < 1) ? 4 : 2)
  const monthName = (iso) => new Date(`${iso.slice(0, 7)}-01T00:00:00`).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', { month: 'long', year: 'numeric' })

  return (
    <Page title={t('sim.title')} meta={t('sim.meta')}>
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <Section title={t('sim.plan')} bodyClassName="space-y-5 px-4 pb-4">
          <div>
            <div className="label mb-2 text-muted-foreground">{t('sim.asset')}: <span className="text-foreground">{label}</span></div>
            <InstrumentPicker
              quick={QUICK_WITH_INDEX}
              markets={['BIST']}
              selected={[keyOf(item)]}
              onPick={(i) => setParams({ s: keyOf(i) }, { replace: true })}
            />
          </div>
          <div>
            <label htmlFor="sim-amount" className="label mb-2 block text-muted-foreground">{t('sim.amount')}</label>
            <MoneyInput id="sim-amount" currency="TRY" value={amount} onChange={setAmount} maxLength={9} />
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {AMOUNTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={amount === a}
                  onClick={() => setAmount(a)}
                  className={cn('press tabular h-11 rounded-full border text-micro md:h-9',
                    amount === a ? 'border-primary/30 bg-primary/10 font-semibold text-primary' : 'border-border bg-card text-foreground hover:bg-secondary')}
                >
                  {num(Number(a), 0)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="label mb-2 text-muted-foreground">{t('sim.years')}</div>
            <Segment label={t('sim.years')} options={YEARS.map((y) => [y, t('sim.yearN').replace('{n}', y)])} value={years} onChange={setYears} />
          </div>
        </Section>

        <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-card md:p-5">
          {isLoading ? <Skeleton className="h-96 w-full" /> : !result ? (
            <p className="py-24 text-center text-ui text-muted-foreground">{t(data?.months?.length ? 'sim.enterAmount' : 'chart.noData')}</p>
          ) : (
            <>
              <p className="tabular text-ui text-muted-foreground">
                {t('sim.sentence').replace('{amount}', tl(Number(amount))).replace('{asset}', label).replace('{start}', monthName(result.points[0].month))}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="tabular text-title font-bold text-foreground">{tl(result.value)}</span>
                <span className={cn('tabular rounded-sm px-2 py-0.5 text-ui font-semibold', result.profit >= 0 ? 'chip-up' : 'chip-down')}>{pct(result.profitPct)}</span>
                <HowItWorks result={result} amount={tl(Number(amount))} units={`${qty(result.units)} ${unit}`} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 md:grid-cols-3">
                <Figure label={t('sim.invested')} value={tl(result.invested)} />
                <Figure label={t('sim.profit')} value={`${result.profit >= 0 ? '+' : ''}${tl(result.profit)}`} tone={pctCls(result.profit)} />
                <Figure label={t('sim.yearly')} value={pct(result.yearlyPct)} tone={pctCls(result.yearlyPct)} />
                <Figure label={t('sim.units')} value={`${qty(result.units)} ${unit}`} />
                <Figure label={t('sim.avgPrice')} value={`${num(result.avgPrice)} ₺`} />
                <Figure label={t('sim.nowPrice')} value={`${num(result.price)} ₺`} />
              </dl>
              <p className="tabular mt-4 border-t border-border pt-4 text-ui text-muted-foreground">
                {t('sim.lump').replace('{invested}', tl(result.invested)).replace('{start}', monthName(result.points[0].month))}{' '}
                <span className="font-semibold text-foreground">{tl(result.lump.value)}</span>{' '}
                <span className={cn('font-semibold', pctCls(result.lump.pct))}>({pct(result.lump.pct)})</span>
              </p>
              {result.purchases.length < years * 12 && (
                <p className="tabular mt-3 text-ui text-warn">{t('sim.short').replace('{n}', result.purchases.length)}</p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro text-muted-foreground">
                <Legend color={color} label={t('sim.value')} value={tl(shown.value)} />
                <Legend color="--muted-foreground" label={t('sim.invested')} value={tl(shown.invested)} />
                <span className="tabular ml-auto">{hover ? monthName(hover.time) : t('sim.today')}</span>
              </div>
              <div className="mt-2">
                <LineChart series={series} format={compactMoney} onHover={setHover} height={280} label={t('sim.title')} />
              </div>
              <p className="mt-3 text-micro text-muted-foreground">{t('sim.note')}</p>
            </>
          )}
        </section>
      </div>
      {result && (
        <Section
          className="mt-4"
          title={t('sim.purchases')}
          meta={t('sim.purchasesMeta').replace('{n}', result.purchases.length).replace('{amount}', tl(Number(amount)))}
          bodyClassName="px-4 pb-4"
        >
          <div className="scroll-quiet max-h-96 overflow-auto" tabIndex={0} role="region" aria-label={t('sim.purchases')}>
            <table className="tabular w-full text-right text-ui text-foreground">
              <thead className="label sticky top-0 bg-popover text-muted-foreground">
                <tr>
                  <th scope="col" className="py-2 text-left font-semibold">{t('sim.month')}</th>
                  <th scope="col" className="py-2 pl-3 font-semibold">{t(item.assetType === 'Currency' ? 'sim.rate' : 'sim.price')}</th>
                  <th scope="col" className="py-2 pl-3 font-semibold">{t('sim.bought')} ({unit})</th>
                  <th scope="col" className="py-2 pl-3 font-semibold">{t('sim.total')} ({unit})</th>
                </tr>
              </thead>
              <tbody>
                {result.purchases.toReversed().map((p) => (
                  <tr key={p.month} className="border-t border-border">
                    <th scope="row" className="py-2 text-left font-medium">{monthName(p.month)}</th>
                    <td className="py-2 pl-3">{num(p.price)} ₺</td>
                    <td className="py-2 pl-3 font-semibold">{qty(p.bought)}</td>
                    <td className="py-2 pl-3 text-muted-foreground">{qty(p.units)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {item.assetType === 'Stock' && item.symbol !== 'XU100' && (
            <p className="mt-3 text-micro text-muted-foreground">{t('sim.splitNote')}</p>
          )}
        </Section>
      )}
      <div className="mt-4">
        <MonthlyReturns market={item.market} symbol={item.symbol} assetType={item.assetType} label={label} />
      </div>
    </Page>
  )
}

// Hesabın adımları, ekrandaki rakamlarla. Dokunmatikte de açılsın diye ipucu değil popover (BL-30).
function HowItWorks({ result, amount, units }) {
  const { t } = useLanguage()
  const price = (v) => `${num(v)} ₺`
  const steps = [
    [t('sim.howUnits'), t('sim.howUnitsText').replace('{amount}', amount).replace('{n}', result.purchases.length).replace('{units}', units)],
    [t('sim.avgPrice'), `${tl(result.invested)} ÷ ${units} = ${price(result.avgPrice)}`],
    [t('sim.value'), `${units} × ${price(result.price)} = ${tl(result.value)}`],
    [t('sim.yearly'), t('sim.howYearly')],
  ]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('sim.how')} className="-my-2 h-11 w-11 self-center text-muted-foreground md:h-9 md:w-9">
          <Info className="h-4 w-4" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('sim.how')} collisionPadding={16} className="w-80 max-w-[calc(100vw-2rem)] p-4 shadow-float">
        <p className="text-body font-semibold text-foreground">{t('sim.how')}</p>
        <dl className="mt-3 space-y-3">
          {steps.map(([label, text]) => (
            <div key={label}>
              <dt className="label text-muted-foreground">{label}</dt>
              <dd className="tabular mt-1 text-ui text-foreground">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-micro text-muted-foreground">{t('sim.howRounding')}</p>
      </PopoverContent>
    </Popover>
  )
}

function Figure({ label, value, tone = 'text-foreground' }) {
  return (
    <div className="min-w-0">
      <dt className="label text-muted-foreground">{label}</dt>
      <dd className={cn('tabular mt-1 break-words text-figure font-bold', tone)}>{value}</dd>
    </div>
  )
}

function Legend({ color, label, value }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className="h-2.5 w-2.5 rounded-full" style={{ background: `hsl(var(${color}))` }} aria-hidden="true" />
      {label} <span className="tabular font-semibold text-foreground">{value}</span>
    </span>
  )
}
