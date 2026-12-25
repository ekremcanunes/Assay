import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useCreateDeposit } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiErrorMessage } from '@/lib/apiError'
import { formatMoney } from '@/lib/format'
import { newIdempotencyKey } from '@/lib/idempotency'
import { toast } from '@/lib/toast'

const QUICK = ['1000', '5000', '10000', '50000']
const CARDS = ['auto', 'approved', 'insufficient_funds', 'limit_exceeded', 'silent']

// Sanal para yükleme. Gerçek kart istenmez; test kartı sahte bankanın ne cevap vereceğini seçer.
export default function DepositForm() {
  const { t } = useLanguage()
  const [amount, setAmount] = useState('')
  const [card, setCard] = useState('auto')
  const [error, setError] = useState(null)
  // Form değişmeden yeniden gönderilen istek aynı anahtarı taşır, ikinci ödeme açılmaz.
  const [key, setKey] = useState(newIdempotencyKey)
  const create = useCreateDeposit()
  const change = (setter) => (value) => { setter(value); setKey(newIdempotencyKey()); setError(null) }

  const submit = (e) => {
    e.preventDefault()
    if (!(Number(amount) > 0) || create.isPending) return
    setError(null)
    create.mutate({ key, data: { amount: Number(amount), card } }, {
      onSuccess: () => { toast.info(t('wallet.depositSent')); change(setAmount)('') },
      onError: (err) => setError(apiErrorMessage(err, t)),
    })
  }

  return (
    <Section title={t('wallet.deposit')}>
      <form onSubmit={submit} className="px-4 pb-4">
        <label htmlFor="deposit-amount" className="label mb-2 block text-muted-foreground">{t('common.amount')}</label>
        <MoneyInput id="deposit-amount" currency="TRY" value={amount} onChange={change(setAmount)} maxLength={9} />
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => change(setAmount)(q)}
              className="press tabular h-11 rounded-full border border-border bg-card text-micro text-foreground hover:bg-secondary md:h-9"
            >
              {formatMoney(Number(q)).replace(/[.,]00$/, '')}
            </button>
          ))}
        </div>
        <label htmlFor="deposit-card" className="label mb-2 mt-4 block text-muted-foreground">{t('wallet.card')}</label>
        <Select value={card} onValueChange={change(setCard)}>
          <SelectTrigger id="deposit-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CARDS.map((c) => <SelectItem key={c} value={c} className="min-h-11 md:min-h-9">{t(`wallet.card.${c}`)}</SelectItem>)}
          </SelectContent>
        </Select>
        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}
        <Button type="submit" className="mt-4 h-12 w-full text-body" disabled={!(Number(amount) > 0) || create.isPending}>
          {create.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {t('wallet.depositAction')}
        </Button>
      </form>
    </Section>
  )
}
