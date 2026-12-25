import { useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { usePositions, useTradeSummary, useWallet } from '@/hooks/queries'
import { Page } from '@/components/Page'
import AlertsButton from '@/components/AlertsButton'
import ChartCard from '@/components/trading/ChartCard'
import OrderForm from '@/components/trading/OrderForm'
import OrderList from '@/components/trading/OrderList'
import PositionList from '@/components/trading/PositionList'
import AccountSummary from '@/components/wallet/AccountSummary'
import { pctCls } from '@/components/market/marketFormat'
import { formatMoney } from '@/lib/format'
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
        {value == null ? '—' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatMoney(Math.abs(value))}`}
      </dd>
    </div>
  )
}

// Sanal borsa (/trading): cüzdandaki sanal parayla BIST hissesi alıp satma.
export default function Trading() {
  const { t } = useLanguage()
  const [draft, setDraft] = useState({ side: 'Buy', symbol: null })
  const formRef = useRef(null)
  const { data: wallet, isLoading } = useWallet()
  const positions = usePositions()
  const { data: summary } = useTradeSummary()
  const lira = wallet?.find((b) => b.currency === 'TRY')

  const trade = (side, symbol) => {
    setDraft({ side, symbol })
    formRef.current?.scrollIntoView({ block: 'center' })
  }

  return (
    <Page title={t('nav.trading')} meta={t('trade.meta')} actions={<AlertsButton symbol={draft.symbol} />}>
      <div className="max-w-screen-2xl space-y-4">
        <AccountSummary
          label={t('trade.total')}
          loading={isLoading || positions.isLoading}
          parts={[
            { key: 'cash', label: t('trade.cash'), value: wallet ? lira?.available ?? 0 : null, dot: 'bg-cat-cash' },
            { key: 'held', label: t('wallet.heldLabel'), value: wallet ? lira?.held ?? 0 : null, dot: 'bg-cat-other' },
            { key: 'stocks', label: t('trade.stocks'), value: sumOf(positions.data, (p) => (p.price == null ? null : p.price * p.quantity)), dot: 'bg-cat-stock' },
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

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div ref={formRef} className="min-w-0 lg:sticky lg:top-28 lg:order-last">
            <OrderForm {...draft} onChange={setDraft} />
          </div>
          <div className="min-w-0 space-y-4">
            <ChartCard symbol={draft.symbol} />
            <PositionList onTrade={trade} />
            <OrderList />
          </div>
        </div>
      </div>
    </Page>
  )
}
