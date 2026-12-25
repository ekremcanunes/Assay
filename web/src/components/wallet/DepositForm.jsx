import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useCreateDeposit } from '@/hooks/queries'
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { compactMoney } from '@/lib/format'
import { apiErrorMessage } from '@/lib/apiError'
import { toast } from '@/lib/toast'

const QUICK = ['1000', '5000', '10000', '50000']

// Sanal para yükleme. Bankanın ne cevap vereceği burada seçilmez; sahte bankanın kendi sayfasında ayarlanır.
export default function DepositForm() {
  const { t } = useLanguage()
  const [amount, setAmount] = useState('')
  const [error, setError] = useState(null)
  const { keyFor, reset } = useIdempotencyKey()
  const create = useCreateDeposit()
  const valid = Number(amount) > 0
  const change = (value) => { setAmount(value); setError(null) }

  const submit = (e) => {
    e.preventDefault()
    if (!valid || create.isPending) return
    setError(null)
    const data = { amount: Number(amount) }
    create.mutate({ data, key: keyFor(data) }, {
      onSuccess: () => { reset(); setAmount(''); toast.info(t('wallet.depositSent')) },
      onError: (err) => setError(apiErrorMessage(err, t)),
    })
  }

  return (
    <Section title={t('wallet.deposit')}>
      <form onSubmit={submit} className="px-4 pb-4">
        <label htmlFor="deposit-amount" className="label mb-2 block text-muted-foreground">{t('common.amount')}</label>
        <MoneyInput id="deposit-amount" currency="TRY" value={amount} onChange={change} maxLength={9} placeholder="0" aria-describedby="deposit-limits" />
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => change(q)}
              className="press tabular h-11 rounded-full border border-border bg-card text-micro text-foreground hover:bg-secondary md:h-9"
            >
              {compactMoney(Number(q))}
            </button>
          ))}
        </div>
        <p id="deposit-limits" className="tabular mt-3 text-micro text-muted-foreground">{t('wallet.depositLimits')}</p>
        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}
        <Button type="submit" className="mt-4 h-12 w-full text-body" disabled={!valid || create.isPending}>
          {create.isPending && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {t('wallet.depositAction')}
        </Button>
      </form>
    </Section>
  )
}
