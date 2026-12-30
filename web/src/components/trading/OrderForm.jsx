import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Minus, Plus } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useInstrument, useOrderPreview, usePlaceOrder, usePositions, useQuote, useWallet } from '@/hooks/queries'
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey'
import InstrumentPicker from '@/components/InstrumentPicker'
import StockBrowser from '@/components/trading/StockBrowser'
import { DeltaChip } from '@/components/DeltaChip'
import { Section, SectionLink } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { Pill } from '@/components/ui/pill'
import { formatMoney, num } from '@/lib/format'
import { apiErrorMessage } from '@/lib/apiError'
import { MAX_QUANTITY, orderEstimator } from '@/lib/orderEstimate'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const SHARES = [25, 50, 75, 100]

function Row({ label, children, strong }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="tabular text-muted-foreground">{label}</dt>
      <dd className={cn('tabular text-foreground', strong && 'text-body font-bold')}>{children}</dd>
    </div>
  )
}

// Sanal piyasa emri. Tutarlar son fiyata göre tahmindir; emir daha sonraki fiyatla gerçekleşir.
// Yön ve hisse sayfada tutulur: hisse listesindeki Al/Sat formu doldurur. Seçili hissenin adı, fiyatı ve günlük
// değişimi formda yazar; grafik hissenin kendi sayfasındadır.
export default function OrderForm({ side, symbol, onChange }) {
  const { t } = useLanguage()
  const [mode, setMode] = useState('count') // count: adet yazılır | amount: tutar yazılır, adet hesaplanır
  const [value, setValue] = useState('')
  const [error, setError] = useState(null)
  const { keyFor, reset } = useIdempotencyKey()
  const { data: positions = [] } = usePositions()
  const { data: wallet, isError: walletFailed } = useWallet()
  const place = usePlaceOrder()
  const { data: info } = useInstrument('BIST', symbol)
  const { data: quote } = useQuote('BIST', symbol)
  const day = quote?.priceInTry != null && quote.previousClose ? (quote.priceInTry / quote.previousClose - 1) * 100 : null

  const buying = side === 'Buy'
  const preview = useOrderPreview(symbol, MAX_QUANTITY)
  const calc = preview.data ? orderEstimator(preview.data) : null
  const unit = calc?.unit(buying) ?? null
  const amountOf = (n) => (Math.ceil(n * unit * 100) / 100).toFixed(2)
  const count = mode === 'count' ? Number(value) : unit ? Math.min(MAX_QUANTITY, Math.floor(Number(value) / unit + 1e-9)) : 0

  const position = positions.find((p) => p.symbol === symbol)
  const sellable = position ? position.quantity - position.lockedQuantity : 0
  // null: cüzdan okunamadı; bakiye 0 sayılmaz
  const available = wallet ? wallet.find((b) => b.currency === 'TRY')?.available ?? 0 : null
  const limit = !buying ? sellable : calc && available != null ? calc.affordable(available) : null
  const estimate = calc?.estimate(count) ?? null
  const noMoney = buying && limit != null && count > limit
  const noShares = !buying && !!symbol && count > sellable
  const ready = count > 0 && !!estimate && limit != null && !noMoney && !noShares

  const change = (next) => { setValue(next); setError(null) }
  const setCount = (n) => change(mode === 'count' ? String(n) : amountOf(n))
  const step = (by) => setCount(Math.min(MAX_QUANTITY, Math.max(1, count + by)))
  const switchMode = (next) => {
    setMode(next)
    change(count > 0 ? (next === 'count' ? String(count) : amountOf(count)) : '')
  }

  const submit = (e) => {
    e.preventDefault()
    if (!ready || place.isPending) return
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
                <Pill key={p.symbol} selected={p.symbol === symbol} onClick={() => { onChange({ side, symbol: p.symbol }); change('') }}>{p.symbol}</Pill>
              ))}
            </div>
          )}
        </div>

        {symbol && (
          <>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate text-ui text-foreground">{info?.name ?? symbol}</span>
                <SectionLink to={`/market/BIST/${symbol}`}>{t('trade.openChart')}</SectionLink>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="tabular text-body font-semibold text-foreground">{formatMoney(quote?.priceInTry)}</span>
                <DeltaChip value={day} />
                <span className="text-micro text-muted-foreground">{t('trade.today')}</span>
              </span>
            </div>
            <Segment
              className="mt-4"
              label={t('trade.inputMode')}
              value={mode}
              onChange={switchMode}
              options={[['count', t('trade.quantity')], ['amount', t('common.amount')]]}
            />
            <p id="order-limit" className="tabular mb-2 mt-3 text-micro text-muted-foreground">
              {t(buying ? 'trade.canBuy' : 'trade.canSell').replace('{n}', limit == null ? '—' : num(limit, 0))}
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
                  <Pill key={share} size="sm" disabled={!(n >= 1)} onClick={() => setCount(n)}>
                    {share === 100 ? t('wallet.all') : `%${share}`}
                  </Pill>
                )
              })}
            </div>
          </>
        )}

        {/* Buradan sonrası yazarken yer değiştirmez: satırlar hep çizilir, uyarının yeri baştan ayrılır */}
        {symbol && mode === 'amount' && (
          <p className="tabular mt-3 min-h-5 text-ui text-foreground">
            {unit && (count > 0 || !(Number(value) > 0)
              ? t(buying ? 'trade.amountBuys' : 'trade.amountSells').replace('{n}', num(count, 0))
              : t('trade.amountTooSmall').replace('{price}', formatMoney(unit)))}
          </p>
        )}
        {symbol && (
          <>
            <dl className="mt-4 space-y-2 rounded-xl bg-secondary p-4 text-ui">
              <Row label={`${num(count, 0)} × ${formatMoney(preview.data?.price)}`}>{formatMoney(estimate?.gross)}</Row>
              <Row label={t('trade.commission')}>{estimate?.commission > 0 && (buying ? '+' : '−')}{formatMoney(estimate?.commission)}</Row>
              <div className="border-t border-border pt-2">
                <Row label={t(buying ? 'trade.estCost' : 'trade.estProceeds')} strong>
                  {formatMoney(estimate && (buying ? estimate.gross + estimate.commission : estimate.gross - estimate.commission))}
                </Row>
              </div>
              {buying && <Row label={t('trade.reserve')}>{formatMoney(estimate?.reserved)}</Row>}
            </dl>
            <p className="tabular mt-3 min-h-12 text-micro text-muted-foreground">
              {preview.data && t(preview.data.sessionOpen ? 'trade.ruleOpen' : 'trade.ruleClosed').replace('{n}', preview.data.priceDelayMinutes)}
              {preview.data && buying && ` ${t('trade.ruleReserve')}`}
            </p>
            <p className="mt-3 min-h-5 text-ui text-destructive" aria-live="polite">
              {preview.isError ? apiErrorMessage(preview.error, t)
                : buying && walletFailed && !wallet ? t('trade.walletError')
                : noMoney ? <>{t('wallet.notEnough')} <Link to="/wallet" className="font-semibold text-primary hover:underline">{t('wallet.depositAction')}</Link></>
                : noShares ? t('trade.notEnoughShares') : null}
            </p>
          </>
        )}
        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}

        <Button type="submit" className="mt-4 h-12 w-full text-body" disabled={!ready || place.isPending}>
          {place.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {t(buying ? 'trade.buyAction' : 'trade.sellAction')}
        </Button>
      </form>
    </Section>
  )
}
