import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useCancelOrder, useOrders } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { num, pctCls } from '@/components/market/marketFormat'
import { useDateTime } from '@/hooks/useDateTime'
import { apiErrorMessage } from '@/lib/apiError'
import { formatMoney } from '@/lib/format'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const REASONS = ['insufficient_funds', 'price_moved', 'user']

// Emirler, yeniden eskiye. Fiyat bekleyen emir iptal edilebilir.
export default function OrderList() {
  const { t } = useLanguage()
  const when = useDateTime()
  const { data: orders = [], isLoading, isError } = useOrders()
  const cancel = useCancelOrder()

  const detailOf = (o) => {
    if (o.status === 'Filled') return t('trade.filledLine').replace('{price}', formatMoney(o.price)).replace('{fee}', formatMoney(o.commission))
    if (REASONS.includes(o.reason)) return t(`trade.reason.${o.reason}`)
    return t(`trade.detail.${o.status}`)
  }

  return (
    <Section title={t('trade.orders')}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.loadError')}</p>
      ) : orders.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.ordersEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {orders.map((o) => {
            const busy = cancel.isPending && cancel.variables === o.id
            return (
              <li key={o.id} className="flex min-h-[64px] items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-foreground">
                    {o.symbol} <span className="tabular font-normal">{t(o.side === 'Buy' ? 'trade.buyN' : 'trade.sellN').replace('{n}', num(o.quantity, 0))}</span>
                  </span>
                  <span className="tabular block text-micro text-muted-foreground">{detailOf(o)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-ui font-semibold text-foreground">{t(`trade.status.${o.status}`)}</span>
                  {o.realizedProfit != null && (
                    <span className={cn('tabular block text-micro font-semibold', pctCls(o.realizedProfit))}>
                      {o.realizedProfit >= 0 ? '+' : '−'}{formatMoney(Math.abs(o.realizedProfit))}
                    </span>
                  )}
                  <span className="tabular block text-micro text-muted-foreground">{when(o.completedAt ?? o.createdAt)}</span>
                </span>
                {o.status === 'Open' && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 md:h-9"
                    disabled={busy}
                    aria-label={t('trade.cancelOrder').replace('{name}', o.symbol)}
                    onClick={() => cancel.mutate(o.id, { onError: (err) => toast.error(apiErrorMessage(err, t)) })}
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : t('common.cancel')}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
