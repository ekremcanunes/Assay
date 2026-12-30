import { useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { isActiveOrder, useFunding, useOrders, usePositions, useTradeSummary, useWallet } from '@/hooks/queries'
import { Page } from '@/components/Page'
import AlertsButton from '@/components/AlertsButton'
import OrderForm from '@/components/trading/OrderForm'
import OrderList from '@/components/trading/OrderList'
import PositionList from '@/components/trading/PositionList'
import AccountSummary from '@/components/wallet/AccountSummary'
import { formatMoney, formatPct, formatSignedMoney, num, pctCls } from '@/lib/format'
import { cn } from '@/lib/utils'

const sumOf = (rows, valueOf) => {
  const values = rows?.map(valueOf)
  return !values || values.some((v) => v == null) ? null : values.reduce((a, b) => a + b, 0)
}

function Figure({ label, value }) {
  return (
    <div>
      <dt className="label text-muted-foreground">{label}</dt>
      <dd className={cn('tabular mt-1 text-figure font-bold', value ? pctCls(value) : 'text-foreground')}>
        {formatSignedMoney(value)}
      </dd>
    </div>
  )
}

// Sanal borsa (/trading): cüzdandaki sanal parayla BIST hissesi alıp satma.
export default function Trading() {
  const { t } = useLanguage()
  const [draft, setDraft] = useState({ side: 'Buy', symbol: null })
  const formRef = useRef(null)
  const ordersRef = useRef(null)
  const { data: wallet, isLoading } = useWallet()
  const positions = usePositions()
  const orders = useOrders()
  const { data: summary } = useTradeSummary()
  const { data: funding } = useFunding()
  const lira = wallet?.find((b) => b.currency === 'TRY')
  // Para yalnız alış emrinde ayrılır; satış emri hisseyi ayırır
  const waiting = orders.data?.filter((o) => isActiveOrder(o) && o.side === 'Buy').length ?? 0
  const stocks = sumOf(positions.data, (p) => (p.price == null ? null : p.price * p.quantity))
  // Başlangıç: cüzdana giren net TL. Hesap değeri eksi başlangıç = açık + gerçekleşen kâr/zarar.
  const start = funding?.netIn
  const gain = lira && stocks != null && start > 0 ? lira.available + lira.held + stocks - start : null

  const trade = (side, symbol) => {
    setDraft({ side, symbol })
    formRef.current?.scrollIntoView({ block: 'center' })
  }

  return (
    <Page title={t('nav.trading')} meta={t('trade.meta')} actions={<AlertsButton symbol={draft.symbol} />}>
      <div className="space-y-4">
        <AccountSummary
          label={t('trade.total')}
          loading={isLoading || positions.isLoading}
          note={gain != null && (
            <span className="tabular">
              {t('trade.start')} <span className="font-semibold text-foreground">{formatMoney(start)}</span>
              {' · '}
              <span className={cn('font-semibold', pctCls(gain))}>{formatSignedMoney(gain)} ({formatPct((gain / start) * 100)})</span>
            </span>
          )}
          parts={[
            { key: 'cash', label: t('trade.cash'), value: wallet ? lira?.available ?? 0 : null, dot: 'bg-cat-cash' },
            {
              key: 'held', label: t('wallet.heldLabel'), value: wallet ? lira?.held ?? 0 : null, dot: 'bg-cat-other',
              // Tutarın hangi emirlere ait olduğu Emirler kartında yazar
              hint: waiting > 0 ? t('trade.waitingN').replace('{n}', num(waiting, 0)) : null,
              onClick: () => ordersRef.current?.scrollIntoView({ block: 'center' }),
            },
            { key: 'stocks', label: t('trade.stocks'), value: stocks, dot: 'bg-cat-stock' },
          ]}
        >
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex">
            <Figure label={t('trade.dayChange')} value={sumOf(positions.data, (p) => (p.price == null || p.previousClose == null ? null : (p.price - p.previousClose) * p.quantity))} />
            <Figure label={t('trade.openProfit')} value={sumOf(positions.data, (p) => (p.price == null ? null : (p.price - p.averageCost) * p.quantity))} />
            <Figure label={t('trade.realized')} value={summary?.realizedProfit} />
            <div>
              <dt className="label text-muted-foreground">{t('trade.paidCommission')}</dt>
              <dd className="tabular mt-1 text-figure font-bold text-foreground">{formatMoney(summary?.commission)}</dd>
            </div>
          </dl>
        </AccountSummary>

        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
          <div ref={formRef} className="min-w-0 lg:sticky lg:top-28">
            <OrderForm {...draft} onChange={setDraft} />
          </div>
          <div className="min-w-0 space-y-4">
            <PositionList onTrade={trade} />
            <div ref={ordersRef}><OrderList query={orders} /></div>
          </div>
        </div>
      </div>
    </Page>
  )
}
