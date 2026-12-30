import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useOrders, useTradeSummary } from '@/hooks/queries'
import { useAccount } from '@/hooks/useAccount'
import { Page } from '@/components/Page'
import AlertsButton from '@/components/AlertsButton'
import AccountCard, { Figure } from '@/components/trading/AccountCard'
import OrderForm from '@/components/trading/OrderForm'
import OrderList from '@/components/trading/OrderList'
import PositionList from '@/components/trading/PositionList'
import { formatMoney } from '@/lib/format'

// Portföy (/portfolio): cüzdandaki sanal parayla BIST hissesi alıp satma.
// ?symbol=THYAO: başka sayfadaki "Al" düğmesinden gelindi, form o hisse seçili açılır (tradePath).
export default function Portfolio() {
  const { t } = useLanguage()
  const [params] = useSearchParams()
  const [draft, setDraft] = useState(() => ({ side: 'Buy', symbol: params.get('symbol')?.toUpperCase() || null }))
  const formRef = useRef(null)
  const ordersRef = useRef(null)
  const account = useAccount()
  const orders = useOrders()
  const { data: summary } = useTradeSummary()

  const trade = (side, symbol) => {
    setDraft({ side, symbol })
    formRef.current?.scrollIntoView({ block: 'center' })
  }

  return (
    <Page title={t('nav.portfolio')} meta={t('trade.meta')} actions={<AlertsButton symbol={draft.symbol} />}>
      <div className="space-y-4">
        {/* Ayrılan tutarın hangi emirlere ait olduğu Emirler kartında yazar */}
        <AccountCard account={account} onHeldClick={() => ordersRef.current?.scrollIntoView({ block: 'center' })}>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex">
            <Figure label={t('trade.dayChange')} value={account.dayChange} />
            <Figure label={t('trade.openProfit')} value={account.openProfit} />
            <Figure label={t('trade.realized')} value={summary?.realizedProfit} />
            <div>
              <dt className="label text-muted-foreground">{t('trade.paidCommission')}</dt>
              <dd className="tabular mt-1 text-figure font-bold text-foreground">{formatMoney(summary?.commission)}</dd>
            </div>
          </dl>
        </AccountCard>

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
