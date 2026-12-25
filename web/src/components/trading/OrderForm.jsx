import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Minus, Plus } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useOrderPreview, usePlaceOrder, usePositions, useWallet } from '@/hooks/queries'
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey'
import InstrumentPicker from '@/components/InstrumentPicker'
import StockBrowser from '@/components/trading/StockBrowser'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { num } from '@/components/market/marketFormat'
import { apiErrorMessage } from '@/lib/apiError'
import { formatMoney } from '@/lib/format'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const SHARES = [25, 50, 75, 100]
const MAX = 1_000_000
const SAMPLE = 1000

function Row({ label, children, strong }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="tabular text-muted-foreground">{label}</dt>
      <dd className={cn('tabular text-foreground', strong && 'text-body font-bold')}>{children}</dd>
    </div>
  )
}

// Sanal piyasa emri. Tutarlar son fiyata göre tahmindir; emir daha sonraki fiyatla gerçekleşir.
// Yön ve hisse sayfada tutulur: grafik aynı hisseyi izler, hisse listesindeki Al/Sat formu doldurur.
export default function OrderForm({ side, symbol, onChange }) {
  const { t } = useLanguage()
  const [mode, setMode] = useState('count') // count: adet yazılır | amount: tutar yazılır, adet hesaplanır
  const [value, setValue] = useState('')
  const [asked, setAsked] = useState(0)
  const [error, setError] = useState(null)
  const { keyFor, reset } = useIdempotencyKey()
  const { data: positions = [] } = usePositions()
  const { data: wallet } = useWallet()
  const place = usePlaceOrder()

  const buying = side === 'Buy'
  // 1000 adetlik örnek: bir adedin komisyonu ve ayrılacak payı kuruş yuvarlaması karışmadan bulunur
  const sample = useOrderPreview(symbol, SAMPLE)
  const fee = sample.data ? sample.data.commission / SAMPLE : 0
  // Bir adet için cüzdandan çıkan (alış) ya da cüzdana giren (satış) para, komisyon dahil
  const unit = sample.data ? sample.data.price + (buying ? fee : -fee) : null
  const amountOf = (n) => (Math.ceil(n * unit * 100) / 100).toFixed(2)
  const count = mode === 'count' ? Number(value) : unit ? Math.min(MAX, Math.floor(Number(value) / unit + 1e-9)) : 0

  // Her tuşta istek gitmesin
  useEffect(() => {
    const id = setTimeout(() => setAsked(count), 300)
    return () => clearTimeout(id)
  }, [count])
  const preview = useOrderPreview(symbol, asked)

  const position = positions.find((p) => p.symbol === symbol)
  const sellable = position ? position.quantity - position.lockedQuantity : 0
  const available = wallet?.find((b) => b.currency === 'TRY')?.available ?? 0
  // Son kontrol sunucudan gelen tutarla yapılır
  const affordable = sample.data ? Math.min(MAX, Math.floor(available / (sample.data.reservedAmount / SAMPLE))) : 0
  const limit = buying ? affordable : sellable
  const estimate = count > 0 && asked === count ? preview.data : null
  const gross = estimate && estimate.price * count
  const noMoney = buying && !!estimate && estimate.reservedAmount > available
  const noShares = !buying && !!symbol && count > sellable

  const change = (next) => { setValue(next); setError(null) }
  const setCount = (n) => change(mode === 'count' ? String(n) : amountOf(n))
  const step = (by) => setCount(Math.min(MAX, Math.max(1, count + by)))
  const switchMode = (next) => {
    setMode(next)
    change(count > 0 ? (next === 'count' ? String(count) : amountOf(count)) : '')
  }

  const submit = (e) => {
    e.preventDefault()
    if (!estimate || noMoney || noShares || place.isPending) return
    setError(null)
    const data = { symbol, side, quantity: count }
    place.mutate({ data, key: keyFor(data) }, {
      onSuccess: () => { reset(); change(''); toast.info(t('trade.sent').replace('{name}', symbol)) },
      onError: (err) => setError(apiErrorMessage(err, t)),
    })
  }

  return (
    <Section title={t('trade.new')}>
      <form onSubmit={submit} className="px-4 pb-4">
        <Segment
          label={t('trade.side')}
          value={side}
          onChange={(v) => {
            // Satışta yalnız eldeki hisse seçili kalabilir
            onChange({ side: v, symbol: v === 'Sell' && !position ? null : symbol })
            change('')
          }}
          options={[['Buy', t('trade.buy')], ['Sell', t('trade.sell')]]}
        />
        <div className="mt-4">
          {buying ? (
            <>
              <InstrumentPicker quick={[]} markets={['BIST']} selected={symbol ? [`BIST:${symbol}`] : []} onPick={(i) => { onChange({ side, symbol: i.symbol }); change('') }} />
              <StockBrowser onPick={(s) => { onChange({ side, symbol: s }); change('') }} />
            </>
          ) : positions.length === 0 ? (
            <p className="text-ui text-muted-foreground">{t('trade.nothingToSell')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {positions.map((p) => (
                <button
                  key={p.symbol}
                  type="button"
                  aria-pressed={p.symbol === symbol}
                  onClick={() => { onChange({ side, symbol: p.symbol }); change('') }}
                  className={cn('press h-11 rounded-full border px-4 text-ui md:h-9',
                    p.symbol === symbol ? 'border-primary/30 bg-primary/10 font-semibold text-primary' : 'border-border bg-card text-foreground hover:bg-secondary')}
                >
                  {p.symbol}
                </button>
              ))}
            </div>
          )}
        </div>

        {symbol && (
          <>
            <Segment
              className="mt-4"
              label={t('trade.inputMode')}
              value={mode}
              onChange={switchMode}
              options={[['count', t('trade.quantity')], ['amount', t('common.amount')]]}
            />
            <p id="order-limit" className="tabular mb-2 mt-3 text-micro text-muted-foreground">
              {t(buying ? 'trade.canBuy' : 'trade.canSell').replace('{n}', num(limit, 0))}
              {mode === 'amount' && unit && limit > 0 && ` · ${formatMoney(limit * unit)}`}
            </p>
            <div className="grid grid-cols-[3rem_minmax(0,1fr)_3rem] gap-2">
              <Button type="button" variant="outline" className="h-12 w-full px-0" disabled={count <= 1} onClick={() => step(-1)} aria-label={t('trade.less')}><Minus className="h-4 w-4" aria-hidden="true" /></Button>
              {mode === 'count' ? (
                <MoneyInput key="count" aria-label={t('trade.quantity')} aria-describedby="order-limit" allowDecimals={false} inputMode="numeric" value={value} onChange={change} maxLength={7} placeholder="0" className="px-3 text-center font-semibold" />
              ) : (
                <MoneyInput key="amount" aria-label={t('common.amount')} aria-describedby="order-limit" currency="TRY" value={value} onChange={change} maxLength={12} placeholder="0" disabled={!unit} className="font-semibold" />
              )}
              <Button type="button" variant="outline" className="h-12 w-full px-0" disabled={!unit} onClick={() => step(1)} aria-label={t('trade.more')}><Plus className="h-4 w-4" aria-hidden="true" /></Button>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {SHARES.map((share) => {
                const n = Math.floor((limit * share) / 100)
                return (
                  <button
                    key={share}
                    type="button"
                    disabled={n < 1}
                    onClick={() => setCount(n)}
                    className="press tabular h-11 rounded-full border border-border bg-card text-micro text-foreground hover:bg-secondary disabled:opacity-50 md:h-9"
                  >
                    {share === 100 ? t('wallet.all') : `%${share}`}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {symbol && mode === 'amount' && unit && Number(value) > 0 && (
          <p className="tabular mt-3 text-ui text-foreground">
            {count > 0
              ? t(buying ? 'trade.amountBuys' : 'trade.amountSells').replace('{n}', num(count, 0))
              : t('trade.amountTooSmall').replace('{price}', formatMoney(unit))}
          </p>
        )}
        {symbol && sample.isError && !(count > 0) && <p className="mt-3 text-ui text-muted-foreground">{apiErrorMessage(sample.error, t)}</p>}
        {symbol && count > 0 && !estimate && (
          <p className="mt-4 text-ui text-muted-foreground">{preview.isError ? apiErrorMessage(preview.error, t) : t('common.loading')}</p>
        )}
        {symbol && estimate && (
          <>
            <dl className="mt-4 space-y-2 rounded-xl bg-secondary p-3 text-ui">
              <Row label={`${num(count, 0)} × ${formatMoney(estimate.price)}`}>{formatMoney(gross)}</Row>
              <Row label={t('trade.commission')}>{buying ? '+' : '−'}{formatMoney(estimate.commission)}</Row>
              <div className="border-t border-border pt-2">
                <Row label={t(buying ? 'trade.estCost' : 'trade.estProceeds')} strong>
                  {formatMoney(buying ? gross + estimate.commission : gross - estimate.commission)}
                </Row>
              </div>
              {buying && <Row label={t('trade.reserve')}>{formatMoney(estimate.reservedAmount)}</Row>}
            </dl>
            <p className="tabular mt-3 text-micro text-muted-foreground">
              {t(estimate.sessionOpen ? 'trade.ruleOpen' : 'trade.ruleClosed').replace('{n}', estimate.priceDelayMinutes)}
              {buying && ` ${t('trade.ruleReserve')}`}
            </p>
          </>
        )}
        {noMoney && (
          <p className="mt-3 text-ui text-destructive">
            {t('wallet.notEnough')} <Link to="/wallet" className="font-semibold text-primary hover:underline">{t('wallet.depositAction')}</Link>
          </p>
        )}
        {noShares && <p className="mt-3 text-ui text-destructive">{t('trade.notEnoughShares')}</p>}
        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}

        <Button type="submit" className="mt-4 h-12 w-full text-body" disabled={!estimate || noMoney || noShares || place.isPending}>
          {place.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {t(buying ? 'trade.buyAction' : 'trade.sellAction')}
        </Button>
      </form>
    </Section>
  )
}
