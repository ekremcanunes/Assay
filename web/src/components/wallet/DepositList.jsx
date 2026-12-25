import { CircleAlert, CircleCheck, CircleX, Clock } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useDeposits } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { useDateTime } from '@/hooks/useDateTime'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const ICONS = { Pending: Clock, Processing: Clock, Review: CircleAlert, Succeeded: CircleCheck, Failed: CircleX }
const REASONS = ['insufficient_funds', 'limit_exceeded', 'suspected_fraud', 'declined']

// Para yüklemeleri ve bankadaki durumları. Bekleyen varken liste kendini tazeler.
export default function DepositList() {
  const { t } = useLanguage()
  const when = useDateTime()
  const { data: deposits = [], isLoading, isError } = useDeposits()

  const detailOf = (d) => {
    if (d.status === 'Failed') return t(`wallet.reason.${REASONS.includes(d.failureReason) ? d.failureReason : 'declined'}`)
    if (d.status === 'Processing' && d.expectedAt) return t('wallet.expected').replace('{date}', when(d.expectedAt))
    return t(`wallet.detail.${d.status}`)
  }

  return (
    <Section title={t('wallet.deposits')}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.loadError')}</p>
      ) : deposits.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.depositsEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {deposits.map((d) => {
            const Icon = ICONS[d.status]
            return (
              <li key={d.id} className="flex min-h-[64px] items-center gap-3 px-4 py-2">
                <Icon className={cn('h-5 w-5 shrink-0', d.status === 'Failed' ? 'text-destructive' : d.status === 'Review' ? 'text-warn' : 'text-muted-foreground')} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-foreground">{t(`wallet.status.${d.status}`)}</span>
                  <span className="tabular block text-micro text-muted-foreground">{detailOf(d)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="tabular block text-body font-semibold text-foreground">{formatMoney(d.amount, d.currency)}</span>
                  <span className="tabular block text-micro text-muted-foreground">{when(d.createdAt)}</span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
