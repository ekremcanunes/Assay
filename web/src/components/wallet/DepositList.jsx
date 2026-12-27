import { useState } from 'react'
import { ChevronDown, CircleAlert, CircleCheck, CircleX, Clock } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useDeposits } from '@/hooks/queries'
import { Section } from '@/components/Section'
import Steps from '@/components/wallet/Steps'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/date'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const ICONS = { Pending: Clock, Processing: Clock, Review: CircleAlert, Succeeded: CircleCheck, Failed: CircleX }
const REASONS = ['insufficient_funds', 'limit_exceeded', 'suspected_fraud', 'declined']
const isOpen = (d) => !['Succeeded', 'Failed'].includes(d.status)
const FIRST = 5

// Para yüklemeleri. Bekleyenlerin adımları açık gelir; bitenler satıra basınca açılır.
export default function DepositList() {
  const { t } = useLanguage()
  const { data: deposits = [], isLoading, isError } = useDeposits()
  const [all, setAll] = useState(false)
  const waiting = deposits.filter(isOpen).length

  return (
    <Section
      title={t('wallet.deposits')}
      meta={waiting > 0 ? t('wallet.waitingN').replace('{n}', waiting) : null}
    >
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.loadError')}</p>
      ) : deposits.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.depositsEmpty')}</p>
      ) : (
        <>
          <ul className="divide-y divide-border border-t border-border">
            {(all ? deposits : deposits.slice(0, FIRST)).map((d) => <DepositRow key={d.id} deposit={d} />)}
          </ul>
          {deposits.length > FIRST && (
            <button type="button" onClick={() => setAll((a) => !a)} className="tabular min-h-11 w-full border-t border-border text-ui font-semibold text-primary hover:bg-secondary">
              {all ? t('wallet.showLess') : t('wallet.showAll').replace('{n}', deposits.length)}
            </button>
          )}
        </>
      )}
    </Section>
  )
}

function DepositRow({ deposit: d }) {
  const { t, lang } = useLanguage()
  const when = (value) => formatDate(value, lang, 'dateTime')
  // null: kullanıcı dokunmadı. Bekleyen açık durur, sonuçlanınca kendiliğinden kapanır.
  const [chosen, setChosen] = useState(null)
  const open = chosen ?? isOpen(d)
  const Icon = ICONS[d.status]

  const detail = d.status === 'Failed'
    ? t(`wallet.reason.${REASONS.includes(d.failureReason) ? d.failureReason : 'declined'}`)
    : t(`wallet.detail.${d.status}`)
  const sent = d.status !== 'Pending'
  const steps = [
    { label: t('wallet.step.received'), note: when(d.createdAt), state: 'done' },
    {
      label: t(d.status === 'Review' ? 'wallet.step.review' : 'wallet.step.bank'),
      note: d.status === 'Processing' && d.expectedAt ? `≈ ${when(d.expectedAt)}` : null,
      state: isOpen(d) ? 'current' : 'done',
    },
    {
      label: t(d.status === 'Failed' ? 'wallet.step.declined' : 'wallet.step.wallet'),
      note: d.completedAt ? when(d.completedAt) : null,
      state: d.status === 'Succeeded' ? 'done' : d.status === 'Failed' ? 'failed' : 'todo',
    },
  ]

  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setChosen(!open)} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2 text-left hover:bg-secondary">
        <Icon className={cn('h-5 w-5 shrink-0', d.status === 'Failed' ? 'text-destructive' : d.status === 'Review' ? 'text-warn' : 'text-muted-foreground')} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-foreground">{t(`wallet.status.${d.status}`)}</span>
          <span className="block text-micro text-muted-foreground">{detail}</span>
        </span>
        <span className="tabular shrink-0 text-body font-semibold text-foreground">{formatMoney(d.amount, d.currency)}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 md:pl-12">
          <Steps steps={steps} />
          {sent && d.reference && (
            <p className="mt-3 break-all text-micro text-muted-foreground">{t('wallet.reference')} <span className="tabular text-foreground">{d.reference}</span></p>
          )}
        </div>
      )}
    </li>
  )
}
