import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { isActiveOrder as isActive, useCancelOrder, useInstrumentNames } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import Steps from '@/components/wallet/Steps'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney, formatSignedMoney, num, pctCls } from '@/lib/format'
import { apiErrorMessage } from '@/lib/apiError'
import { SymbolBadge } from '@/components/SymbolBadge'
import { formatDate } from '@/lib/date'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const REASONS = ['insufficient_funds', 'price_moved', 'user']

// Emirler: bekleyenler adımlarıyla, geçmiş tek satırla. Kullanıcı seçmediyse bekleyen varken o sekme açılır.
// query: sayfanın useOrders sonucu (özet kartı da aynı listeyi okur).
export default function OrderList({ query }) {
  const { t } = useLanguage()
  const { data: orders = [], isLoading, isError } = query
  const names = useInstrumentNames('BIST', [...new Set(orders.map((o) => o.symbol))])
  const [chosen, setChosen] = useState(null)
  const active = orders.filter(isActive)
  const tab = chosen ?? (active.length > 0 ? 'active' : 'past')
  const shown = tab === 'active' ? active : orders.filter((o) => !isActive(o))

  return (
    <Section
      title={t('trade.orders')}
      action={
        <Segment
          label={t('trade.orders')}
          value={tab}
          className="tabular"
          onChange={setChosen}
          options={[['active', active.length > 0 ? `${t('trade.tabActive')} (${active.length})` : t('trade.tabActive')], ['past', t('trade.tabPast')]]}
        />
      }
    >
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.loadError')}</p>
      ) : shown.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t(tab === 'active' ? 'trade.activeEmpty' : 'trade.ordersEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {shown.map((o) => (tab === 'active' ? <ActiveOrder key={o.id} order={o} name={names[o.symbol]} /> : <PastOrder key={o.id} order={o} name={names[o.symbol]} />))}
        </ul>
      )}
    </Section>
  )
}

// name: şirket adı; sembolün altında ayrı satırda, koyu yazılır (TP-08).
function Name({ order: o, name, detail }) {
  const { t } = useLanguage()
  return (
    <>
      <SymbolBadge symbol={o.symbol} />
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-foreground">
          {o.symbol} <span className="tabular font-normal">{t(o.side === 'Buy' ? 'trade.buyN' : 'trade.sellN').replace('{n}', num(o.quantity, 0))}</span>
        </span>
        {name && <span className="block truncate text-micro text-foreground">{name}</span>}
        <span className="tabular block text-micro text-muted-foreground">{detail}</span>
      </span>
    </>
  )
}

function ActiveOrder({ order: o, name }) {
  const { t, lang } = useLanguage()
  const when = (value) => formatDate(value, lang, 'dateTime')
  const cancel = useCancelOrder()
  const waiting = o.status === 'AwaitingFunds'
  const steps = [
    { label: t('trade.step.received'), note: when(o.createdAt), state: 'done' },
    // Satışta para ayrılmaz, hisse emir anında kilitlenir
    { label: t(waiting ? 'trade.step.fundsNow' : o.side === 'Buy' ? 'trade.step.funds' : 'trade.step.shares'), state: waiting ? 'current' : 'done' },
    { label: t('trade.step.price'), note: waiting ? null : t('trade.earliest').replace('{date}', when(o.earliestFillAt)), state: waiting ? 'todo' : 'current' },
    { label: t('trade.step.filled'), state: 'todo' },
  ]
  return (
    <li className="px-4 py-3">
      <div className="flex min-h-11 items-center gap-3">
        <Name order={o} name={name} detail={o.side === 'Buy' ? t(waiting ? 'trade.reservingLine' : 'trade.reservedLine').replace('{amount}', formatMoney(o.reservedAmount)) : t('trade.lockedLine')} />
        {!waiting && (
          <Button
            type="button"
            variant="outline"
            className="h-11 md:h-9"
            disabled={cancel.isPending}
            aria-label={t('trade.cancelOrder').replace('{name}', o.symbol)}
            onClick={() => cancel.mutate(o.id, { onError: (err) => toast.error(apiErrorMessage(err, t)) })}
          >
            {cancel.isPending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : t('common.cancel')}
          </Button>
        )}
      </div>
      <div className="mt-3 md:pl-[52px]"><Steps steps={steps} /></div>
    </li>
  )
}

function PastOrder({ order: o, name }) {
  const { t, lang } = useLanguage()
  const when = (value) => formatDate(value, lang, 'dateTime')
  const filled = o.status === 'Filled'
  const detail = filled
    ? t('trade.filledLine').replace('{price}', formatMoney(o.price)).replace('{fee}', formatMoney(o.commission))
    : t(REASONS.includes(o.reason) ? `trade.reason.${o.reason}` : `trade.detail.${o.status}`)
  return (
    <li className="flex min-h-[64px] items-center gap-3 px-4 py-2">
      <Name order={o} name={name} detail={detail} />
      <span className="shrink-0 text-right">
        <span className="tabular block text-ui font-semibold text-foreground">{filled ? formatMoney(o.price * o.quantity) : t(`trade.status.${o.status}`)}</span>
        {o.realizedProfit != null && (
          <span className={cn('tabular block text-micro font-semibold', pctCls(o.realizedProfit))}>
            {formatSignedMoney(o.realizedProfit)}
          </span>
        )}
        <span className="tabular block text-micro text-muted-foreground">{when(o.completedAt ?? o.createdAt)}</span>
      </span>
    </li>
  )
}
