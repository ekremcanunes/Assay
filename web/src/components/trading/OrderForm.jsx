import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useOrderPreview, usePlaceOrder, usePositions, useWallet } from '@/hooks/queries'
import InstrumentPicker from '@/components/InstrumentPicker'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { apiErrorMessage } from '@/lib/apiError'
import { formatMoney } from '@/lib/format'
import { newIdempotencyKey } from '@/lib/idempotency'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

function Row({ label, children, strong }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('tabular text-foreground', strong && 'font-bold')}>{children}</dd>
    </div>
  )
}

// Sanal piyasa emri. Tutarlar son fiyata göre tahmindir; emir daha sonraki fiyatla gerçekleşir.
export default function OrderForm() {
  const { t } = useLanguage()
  const [side, setSide] = useState('Buy')
  const [symbol, setSymbol] = useState(null)
  const [quantity, setQuantity] = useState('')
  const [asked, setAsked] = useState(0)
  const [error, setError] = useState(null)
  const [key, setKey] = useState(newIdempotencyKey)
  const { data: positions = [] } = usePositions()
  const { data: wallet } = useWallet()
  const place = usePlaceOrder()

  const count = Number(quantity)
  // Her tuşta istek gitmesin
  useEffect(() => {
    const id = setTimeout(() => setAsked(count), 300)
    return () => clearTimeout(id)
  }, [count])
  const preview = useOrderPreview(symbol, asked)

  const position = positions.find((p) => p.symbol === symbol)
  const sellable = position ? position.quantity - position.lockedQuantity : 0
  const available = wallet?.find((b) => b.currency === 'TRY')?.available ?? 0
  const estimate = count > 0 && asked === count ? preview.data : null
  const total = estimate && estimate.price * count
  const buying = side === 'Buy'
  const noMoney = buying && !!estimate && estimate.reservedAmount > available
  const noShares = !buying && count > sellable

  const change = (setter, value) => { setter(value); setKey(newIdempotencyKey()); setError(null) }

  const submit = (e) => {
    e.preventDefault()
    if (!estimate || noMoney || noShares || place.isPending) return
    setError(null)
    place.mutate({ key, data: { symbol, side, quantity: count } }, {
      onSuccess: () => { toast.info(t('trade.sent').replace('{name}', symbol)); change(setQuantity, '') },
      onError: (err) => setError(apiErrorMessage(err, t)),
    })
  }

  return (
    <Section title={t('trade.new')}>
      <form onSubmit={submit} className="px-4 pb-4">
        <Segment
          label={t('trade.side')}
          value={side}
          onChange={(v) => { change(setSide, v); setSymbol(null); setQuantity('') }}
          options={[['Buy', t('trade.buy')], ['Sell', t('trade.sell')]]}
        />
        <div className="mt-4">
          {buying ? (
            <InstrumentPicker quick={[]} markets={['BIST']} selected={symbol ? [`BIST:${symbol}`] : []} onPick={(i) => change(setSymbol, i.symbol)} />
          ) : positions.length === 0 ? (
            <p className="text-ui text-muted-foreground">{t('trade.nothingToSell')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {positions.map((p) => (
                <button
                  key={p.symbol}
                  type="button"
                  aria-pressed={p.symbol === symbol}
                  onClick={() => change(setSymbol, p.symbol)}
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
            <div className="mb-2 mt-4 flex items-center justify-between gap-3">
              <label htmlFor="order-quantity" className="label text-muted-foreground">{t('trade.quantity').replace('{name}', symbol)}</label>
              {!buying && (
                <button
                  type="button"
                  disabled={sellable === 0}
                  onClick={() => change(setQuantity, String(sellable))}
                  className="tabular -my-3 min-h-11 text-micro font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                >
                  {t('trade.sellAll').replace('{n}', sellable)}
                </button>
              )}
            </div>
            <MoneyInput id="order-quantity" allowDecimals={false} inputMode="numeric" value={quantity} onChange={(v) => change(setQuantity, v)} maxLength={7} />
          </>
        )}

        {symbol && count > 0 && (
          estimate ? (
            <dl className="mt-4 space-y-2 rounded-xl bg-secondary p-3 text-ui">
              <Row label={t('trade.lastPrice')}>{formatMoney(estimate.price)}</Row>
              <Row label={t('trade.commission')}>{formatMoney(estimate.commission)}</Row>
              <Row label={t(buying ? 'trade.estCost' : 'trade.estProceeds')} strong>
                {formatMoney(buying ? total + estimate.commission : total - estimate.commission)}
              </Row>
              {buying && <Row label={t('trade.reserve')}>{formatMoney(estimate.reservedAmount)}</Row>}
            </dl>
          ) : (
            <p className="mt-4 text-ui text-muted-foreground">{preview.isError ? apiErrorMessage(preview.error, t) : t('common.loading')}</p>
          )
        )}
        {estimate && (
          <p className="mt-3 text-micro text-muted-foreground">
            {t(estimate.sessionOpen ? 'trade.ruleOpen' : 'trade.ruleClosed').replace('{n}', estimate.priceDelayMinutes)}
            {buying && ` ${t('trade.ruleReserve')}`}
          </p>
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
