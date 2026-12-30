import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, Minus, Plus } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useInstrument, useOrderPreview, useOrders, usePlaceOrder, usePositions, useQuote, useWallet } from '@/hooks/queries'
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import OrderSeal from '@/components/trading/OrderSeal'
import { DeltaChip } from '@/components/DeltaChip'
import { Segment } from '@/components/Segment'
import { SymbolBadge } from '@/components/SymbolBadge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { MoneyInput } from '@/components/ui/money-input'
import { Pill } from '@/components/ui/pill'
import { formatDate } from '@/lib/date'
import { formatMoney, num } from '@/lib/format'
import { apiErrorMessage } from '@/lib/apiError'
import { MAX_QUANTITY, orderEstimator } from '@/lib/orderEstimate'
import { cn } from '@/lib/utils'

const SHARES = [25, 50, 75, 100]
const REASONS = ['insufficient_funds', 'price_moved', 'user']

// Para ayrılana kadar emir kabul edilmiş sayılmaz: tik, sunucunun cevabından sonra çizilir.
const phaseOf = (order) => {
  if (!order) return 'form'
  if (order.status === 'AwaitingFunds') return 'wait'
  return ['Rejected', 'Cancelled'].includes(order.status) ? 'fail' : 'done'
}

// Emir penceresi: tek hisse, tek iş. Emir verilince aynı pencere sonuca döner.
// Arka plan bulanıktır (.order-veil); tik çizilirken tikten dışa bir dalga yayılır, geçtiği yer bir an netleşir.
export default function OrderDialog({ side: initialSide, symbol, onClose }) {
  const [placed, setPlaced] = useState(null) // { order, height }
  const veilRef = useRef(null)
  const sealRef = useRef(null)
  const { data: orders } = useOrders()
  const order = placed && (orders?.find((o) => o.id === placed.order.id) ?? placed.order)
  const phase = phaseOf(order)

  // Dalga işaretin ortasından başlar (telefonda pencere altta, masaüstünde ortadadır)
  useLayoutEffect(() => {
    if (phase !== 'done') return
    const box = sealRef.current.getBoundingClientRect()
    veilRef.current.style.setProperty('--x', `${box.left + box.width / 2}px`)
    veilRef.current.style.setProperty('--y', `${box.top + box.height / 2}px`)
  }, [phase])

  return (
    <Modal open onClose={onClose} label={symbol} veil={<div ref={veilRef} className="order-veil absolute inset-0" data-phase={phase} />}>
      {order
        ? <Result order={order} phase={phase} height={placed.height} sealRef={sealRef} onClose={onClose} />
        : <Form initialSide={initialSide} symbol={symbol} onPlaced={(data, height) => setPlaced({ order: data, height })} onClose={onClose} />}
    </Modal>
  )
}

// Tutarlar son fiyata göre tahmindir; emir daha sonraki fiyatla gerçekleşir.
function Form({ initialSide, symbol, onPlaced, onClose }) {
  const { t } = useLanguage()
  const formRef = useRef(null)
  const wide = useMediaQuery('(min-width: 48rem)') // telefonda klavye kendiliğinden açılıp pencereyi örtmesin
  const [side, setSide] = useState(initialSide)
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
  const tooMany = limit != null && count > limit
  const ready = count > 0 && !!estimate && limit != null && !tooMany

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
      // Sonuç formun yüksekliğinde açılır; pencere zıplamaz
      onSuccess: (res) => { reset(); onPlaced(res.data, formRef.current?.offsetHeight) },
      onError: (err) => setError(apiErrorMessage(err, t)),
    })
  }

  // Hiç alınamıyor ya da satılamıyorsa "En çok 0" yerine sebebi yazılır
  const blocked = limit !== 0 ? null
    : !buying ? t('trade.noneToSell')
    : available > 0 ? t('trade.cannotAfford').replace('{amount}', formatMoney(available))
    : t('trade.noCash')
  const problem = preview.isError ? apiErrorMessage(preview.error, t)
    : buying && walletFailed && !wallet ? t('trade.walletError')
    : tooMany && !blocked ? t(buying ? 'wallet.notEnough' : 'trade.notEnoughShares')
    : error

  return (
    <form ref={formRef} onSubmit={submit}>
      <div className="flex items-center gap-3">
        <SymbolBadge symbol={symbol} />
        <h2 className="min-w-0 flex-1 truncate text-head font-bold text-foreground">{symbol}</h2>
        <div className="tabular shrink-0 text-head font-bold text-foreground">{formatMoney(quote?.priceInTry)}</div>
      </div>
      {/* Şirket adı kesilmez; uzunsa alt satıra geçer */}
      <div className="mt-2 flex items-start justify-between gap-3">
        <p className="min-w-0 text-body text-foreground">{info?.name}</p>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="text-micro text-muted-foreground">{t('trade.today')}</span>
          <DeltaChip value={day} />
        </div>
      </div>

      <Segment
        className="mt-5"
        label={t('trade.side')}
        value={side}
        onChange={(v) => { setSide(v); change('') }}
        options={[['Buy', t('trade.buy')], ['Sell', t('trade.sell')]]}
      />
      <Segment
        className="mt-2"
        label={t('trade.inputMode')}
        value={mode}
        onChange={switchMode}
        options={[['count', t('trade.quantity')], ['amount', t('common.amount')]]}
      />

      {blocked ? (
        <div id="order-limit" className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3 rounded-lg bg-secondary px-3">
          <span className="tabular py-2 text-ui font-semibold text-foreground">{blocked}</span>
          {buying && <Link to="/wallet" onClick={onClose} className="inline-flex min-h-11 items-center text-ui font-semibold text-primary hover:underline">{t('wallet.depositAction')} →</Link>}
        </div>
      ) : (
        <p id="order-limit" className="tabular mb-2 mt-3 text-micro text-muted-foreground">
          {t(buying ? 'trade.canBuy' : 'trade.canSell').replace('{n}', limit == null ? '—' : num(limit, 0))}
          {mode === 'amount' && unit && limit > 0 && ` · ${formatMoney(limit * unit)}`}
        </p>
      )}
      <div className={cn('grid grid-cols-[3rem_minmax(0,1fr)_3rem] gap-2', blocked && 'mt-2')}>
        <Button type="button" variant="outline" className="h-12 w-full px-0" disabled={count <= 1} onClick={() => step(-1)} aria-label={t('trade.less')}><Minus className="h-4 w-4" aria-hidden="true" /></Button>
        {mode === 'count' ? (
          <MoneyInput key="count" autoFocus={wide} aria-label={t('trade.quantity')} aria-describedby="order-limit" allowDecimals={false} inputMode="numeric" value={value} onChange={change} maxLength={7} placeholder="0" className="px-3 text-center font-semibold" />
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

      {/* Buradan sonrası yazarken yer değiştirmez: satırlar hep çizilir, uyarının yeri baştan ayrılır */}
      {mode === 'amount' && (
        <p className="tabular mt-3 min-h-5 text-ui text-foreground">
          {unit && (count > 0 || !(Number(value) > 0)
            ? t(buying ? 'trade.amountBuys' : 'trade.amountSells').replace('{n}', num(count, 0))
            : t('trade.amountTooSmall').replace('{price}', formatMoney(unit)))}
        </p>
      )}
      <dl className="mt-4 space-y-2 rounded-xl bg-secondary p-4 text-ui">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="min-w-0 text-foreground">
            {t(buying ? 'trade.estCost' : 'trade.estProceeds')}
            <span className="tabular block text-micro text-muted-foreground">{t(buying ? 'trade.feeIn' : 'trade.feeOut').replace('{fee}', formatMoney(estimate?.commission))}</span>
          </dt>
          <dd className="tabular text-figure font-bold text-foreground">
            {formatMoney(estimate && (buying ? estimate.gross + estimate.commission : estimate.gross - estimate.commission))}
          </dd>
        </div>
        {buying && (
          <div className="flex justify-between gap-3 border-t border-border pt-2">
            <dt className="text-muted-foreground">{t('trade.reserve')}</dt>
            <dd className="tabular text-foreground">{formatMoney(estimate?.reserved)}</dd>
          </div>
        )}
      </dl>
      <p className="tabular mt-3 min-h-12 text-micro text-muted-foreground">
        {preview.data && t(preview.data.sessionOpen ? 'trade.ruleOpen' : 'trade.ruleClosed').replace('{n}', preview.data.priceDelayMinutes)}
        {preview.data && buying && ` ${t('trade.ruleReserve')}`}
      </p>

      {/* Kısa ekranda form kayar, ana eylem altta sabit kalır (MB-06). Eksi pay pencerenin alt boşluğunu örter. */}
      <div className="sticky bottom-0 -mx-6 -mb-[calc(1.5rem+env(safe-area-inset-bottom))] bg-popover px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 md:-mb-6 md:pb-6">
        <p className="min-h-5 text-ui text-destructive" aria-live="polite">{problem}</p>
        <Button type="submit" className="mt-2 h-12 w-full text-body" disabled={!ready || place.isPending}>
          {place.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {t(buying ? 'trade.buyAction' : 'trade.sellAction')}
        </Button>
      </div>
    </form>
  )
}

function Result({ order: o, phase, height, sealRef, onClose }) {
  const { t, lang } = useLanguage()
  const navigate = useNavigate()
  const buying = o.side === 'Buy'
  const title = t(phase === 'wait' ? 'trade.placing' : phase === 'done' ? 'trade.placed' : `trade.detail.${o.status}`)
  const lines = phase === 'wait' ? [t('trade.reservingLine').replace('{amount}', formatMoney(o.reservedAmount))]
    : phase === 'fail' ? (REASONS.includes(o.reason) ? [t(`trade.reason.${o.reason}`)] : [])
    : [
        buying ? t('trade.reservedLine').replace('{amount}', formatMoney(o.reservedAmount)) : t('trade.lockedLine'),
        t('trade.fillsAt').replace('{date}', formatDate(o.earliestFillAt, lang, 'dateTime')),
      ]
  const viewOrder = () => { onClose(); navigate('/portfolio', { state: { showOrders: true } }) }

  return (
    <div className="flex flex-col" style={{ minHeight: height }}>
      <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
        <OrderSeal ref={sealRef} phase={phase} symbol={o.symbol} />
        {/* key: aşama değişince satırlar yeniden sırayla belirir */}
        <div key={phase} className="seal-lines mt-6" data-phase={phase} aria-live="polite">
          <h2 className="text-head font-bold text-foreground">{title}</h2>
          <p className="tabular mt-1 text-body font-semibold text-foreground">
            {o.symbol} · {t(buying ? 'trade.buyN' : 'trade.sellN').replace('{n}', num(o.quantity, 0))}
          </p>
          {lines.map((line) => <p key={line} className="tabular mt-1 text-ui text-muted-foreground">{line}</p>)}
        </div>
      </div>
      <div className="flex gap-3">
        {phase === 'fail' && o.reason === 'insufficient_funds' ? (
          <Button type="button" variant="outline" className="h-12 flex-1" onClick={() => { onClose(); navigate('/wallet') }}>{t('wallet.depositAction')}</Button>
        ) : (
          <Button type="button" variant="outline" className="h-12 flex-1" onClick={viewOrder}>{t('trade.viewOrder')}</Button>
        )}
        <Button type="button" autoFocus className="h-12 flex-1" onClick={onClose}>{t('trade.ok')}</Button>
      </div>
    </div>
  )
}
