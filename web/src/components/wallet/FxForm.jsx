import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAcceptQuote, useCreateQuote, useWallet } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { num } from '@/components/market/marketFormat'
import { apiErrorMessage } from '@/lib/apiError'
import { formatMoney } from '@/lib/format'
import { toast } from '@/lib/toast'

// TL ↔ dolar çevirme: önce süreli teklif alınır, sonra onaylanır. Kur onaya kadar değişmez.
export default function FxForm() {
  const { t } = useLanguage()
  const { data: wallet } = useWallet()
  const [from, setFrom] = useState('TRY')
  const [amount, setAmount] = useState('')
  const [quote, setQuote] = useState(null)
  const [left, setLeft] = useState(0)
  const [error, setError] = useState(null)
  const create = useCreateQuote()
  const accept = useAcceptQuote()
  const available = wallet?.find((b) => b.currency === from)?.available ?? 0
  const tooMuch = Number(amount) > available

  useEffect(() => {
    if (!quote) return
    const end = Date.now() + quote.expiresInSeconds * 1000
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [quote])

  const reset = () => { setQuote(null); setError(null) }
  const fail = (err) => setError(apiErrorMessage(err, t))

  const askQuote = (e) => {
    e.preventDefault()
    if (!(Number(amount) > 0) || tooMuch || create.isPending) return
    setError(null)
    create.mutate({ from, amount: Number(amount) }, { onSuccess: setQuote, onError: fail })
  }
  const convert = () => {
    setError(null)
    accept.mutate(quote.id, {
      onSuccess: () => {
        toast.success(t('wallet.fxDone').replace('{amount}', formatMoney(quote.toAmount, quote.to)))
        reset()
        setAmount('')
      },
      onError: fail,
    })
  }

  return (
    <Section title={t('wallet.fx')}>
      <form onSubmit={askQuote} className="px-4 pb-4">
        <Segment
          label={t('wallet.fx')}
          value={from}
          onChange={(v) => { setFrom(v); setAmount(''); reset() }}
          options={[['TRY', t('wallet.fxBuy')], ['USD', t('wallet.fxSell')]]}
        />
        <div className="mb-2 mt-4 flex items-center justify-between gap-3">
          <label htmlFor="fx-amount" className="label text-muted-foreground">{t('wallet.fxGive')}</label>
          <button
            type="button"
            disabled={available <= 0}
            onClick={() => { setAmount(String(available)); reset() }}
            className="tabular -my-3 min-h-11 text-micro font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
          >
            {t('wallet.useAll').replace('{amount}', formatMoney(available, from))}
          </button>
        </div>
        <MoneyInput id="fx-amount" currency={from} value={amount} onChange={(v) => { setAmount(v); reset() }} maxLength={12} />
        {tooMuch && <p className="mt-2 text-ui text-destructive">{t('wallet.notEnough')}</p>}

        {quote && (
          <dl className="mt-4 space-y-2 rounded-xl bg-secondary p-3 text-ui">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('wallet.fxGet')}</dt>
              <dd className="tabular font-bold text-foreground">{formatMoney(quote.toAmount, quote.to)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('wallet.fxRate')}</dt>
              <dd className="tabular text-foreground">1 $ = {num(quote.rate, 4)} ₺</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('wallet.fxValid')}</dt>
              <dd className="tabular text-foreground">{left > 0 ? t('wallet.seconds').replace('{n}', left) : t('wallet.fxExpired')}</dd>
            </div>
          </dl>
        )}
        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}

        {quote && left > 0 ? (
          <Button key="accept" type="button" onClick={convert} className="mt-4 h-12 w-full text-body" disabled={accept.isPending}>
            {accept.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t('wallet.fxAction')}
          </Button>
        ) : (
          <Button key="quote" type="submit" variant="outline" className="mt-4 h-12 w-full text-body" disabled={!(Number(amount) > 0) || tooMuch || create.isPending}>
            {create.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t(quote ? 'wallet.fxRenew' : 'wallet.fxQuote')}
          </Button>
        )}
      </form>
    </Section>
  )
}
