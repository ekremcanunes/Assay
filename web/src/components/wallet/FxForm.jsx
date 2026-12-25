import { useEffect, useState } from 'react'
import { ArrowUpDown, Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAcceptQuote, useCreateQuote, useUsdRate, useWallet } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { num } from '@/components/market/marketFormat'
import { apiErrorMessage } from '@/lib/apiError'
import { formatMoney } from '@/lib/format'
import { toast } from '@/lib/toast'

const SHARES = [25, 50, 100]

// TL ↔ dolar çevirme: önce süreli teklif alınır, sonra onaylanır. Teklif gelene kadar alınacak tutar
// piyasa kuruyla tahmindir ve "≈" ile yazılır; teklifteki tutar kesindir.
export default function FxForm() {
  const { t } = useLanguage()
  const { data: wallet } = useWallet()
  const usdRate = useUsdRate()
  const [from, setFrom] = useState('TRY')
  const [amount, setAmount] = useState('')
  const [quote, setQuote] = useState(null)
  const [left, setLeft] = useState(0)
  const [error, setError] = useState(null)
  const create = useCreateQuote()
  const accept = useAcceptQuote()

  const to = from === 'TRY' ? 'USD' : 'TRY'
  const available = wallet?.find((b) => b.currency === from)?.available ?? 0
  const tooMuch = Number(amount) > available
  const ready = Number(amount) > 0 && !tooMuch
  const active = quote && left > 0
  const estimate = usdRate && Number(amount) > 0 ? (from === 'TRY' ? Number(amount) / usdRate : Number(amount) * usdRate) : null

  useEffect(() => {
    if (!quote) return
    const end = Date.now() + quote.expiresInSeconds * 1000
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [quote])

  const change = (value) => { setAmount(value); setQuote(null); setError(null) }
  const fail = (err) => setError(apiErrorMessage(err, t))

  const askQuote = (e) => {
    e.preventDefault()
    if (!ready || create.isPending || active) return
    setError(null)
    create.mutate({ from, amount: Number(amount) }, { onSuccess: setQuote, onError: fail })
  }
  const convert = () => {
    setError(null)
    accept.mutate(quote.id, {
      onSuccess: () => {
        toast.success(t('wallet.fxDone').replace('{amount}', formatMoney(quote.toAmount, quote.to)))
        change('')
      },
      onError: fail,
    })
  }

  return (
    <Section title={t('wallet.fx')} meta={usdRate ? `1 $ ≈ ${num(usdRate)} ₺` : null}>
      <form onSubmit={askQuote} className="px-4 pb-4">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <label htmlFor="fx-amount" className="label text-muted-foreground">{t('wallet.fxGive')}</label>
          <span className="tabular text-micro text-muted-foreground">{t('wallet.availableN').replace('{amount}', formatMoney(available, from))}</span>
        </div>
        <MoneyInput id="fx-amount" currency={from} value={amount} onChange={change} maxLength={12} placeholder="0" disabled={accept.isPending} />
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {SHARES.map((share) => (
            <button
              key={share}
              type="button"
              disabled={available <= 0 || accept.isPending}
              onClick={() => change(String(Math.floor(available * share) / 100))}
              className="press tabular h-11 rounded-full border border-border bg-card text-micro text-foreground hover:bg-secondary disabled:opacity-50 md:h-9"
            >
              {share === 100 ? t('wallet.all') : `%${share}`}
            </button>
          ))}
        </div>

        <div className="my-3 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
          <button
            type="button"
            disabled={accept.isPending}
            onClick={() => { setFrom(to); change('') }}
            aria-label={t(from === 'TRY' ? 'wallet.swapToTry' : 'wallet.swapToUsd')}
            className="press grid h-11 w-11 place-items-center rounded-full border border-border bg-card text-foreground hover:bg-secondary md:h-9 md:w-9"
          >
            <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
        </div>

        <div className="rounded-xl bg-secondary p-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="label text-muted-foreground">{t('wallet.fxGet')}</span>
            <span className="tabular text-figure font-bold text-foreground">
              {active ? formatMoney(quote.toAmount, to) : estimate ? `≈ ${formatMoney(estimate, to)}` : formatMoney(0, to)}
            </span>
          </div>
          {quote && (
            <div className="mt-2 border-t border-border pt-2 text-micro text-muted-foreground">
              <div className="tabular flex justify-between gap-3">
                <span>{t('wallet.fxRate')} 1 $ = {num(quote.rate, 4)} ₺</span>
                <span>{left > 0 ? t('wallet.fxValidN').replace('{n}', left) : t('wallet.fxExpired')}</span>
              </div>
              {active && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-input" aria-hidden="true">
                  <div className="h-full bg-muted-foreground transition-[width] duration-500 ease-linear motion-reduce:transition-none" style={{ width: `${(left / quote.expiresInSeconds) * 100}%` }} />
                </div>
              )}
            </div>
          )}
        </div>
        {/* Yeri baştan ayrılır: yazarken form oynamaz */}
        <p className="mt-3 min-h-5 text-ui text-destructive" aria-live="polite">{tooMuch && t('wallet.notEnough')}</p>
        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}

        {active ? (
          <Button key="accept" type="button" onClick={convert} className="mt-4 h-12 w-full text-body" disabled={accept.isPending}>
            {accept.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t('wallet.fxAction')}
          </Button>
        ) : (
          <Button key="quote" type="submit" variant="outline" className="mt-4 h-12 w-full text-body" disabled={!ready || create.isPending}>
            {create.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t(quote ? 'wallet.fxRenew' : 'wallet.fxQuote')}
          </Button>
        )}
      </form>
    </Section>
  )
}
