import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useOpenOrder } from '@/contexts/OrderContext'
import { useOrders, useTradeSummary } from '@/hooks/queries'
import { useAccount } from '@/hooks/useAccount'
import { Page } from '@/components/Page'
import AlertsButton from '@/components/AlertsButton'
import AccountCard, { Figure } from '@/components/trading/AccountCard'
import OrderList from '@/components/trading/OrderList'
import PositionList from '@/components/trading/PositionList'
import StockFinder from '@/components/trading/StockFinder'
import { formatMoney } from '@/lib/format'

// Portföy (/portfolio): cüzdandaki sanal parayla BIST hissesi alıp satma.
// Emir, hisse seçilince açılan pencereden verilir (OrderDialog).
export default function Portfolio() {
  const { t } = useLanguage()
  const { state, key } = useLocation()
  const openOrder = useOpenOrder()
  const ordersRef = useRef(null)
  const account = useAccount()
  const orders = useOrders()
  const { data: summary } = useTradeSummary()

  const showOrders = () => ordersRef.current?.scrollIntoView({ block: 'center' })

  // Emir onayındaki "Emri gör". Bir kare beklenir: sayfa değişiminde Layout önce en üste kaydırır.
  useEffect(() => {
    if (!state?.showOrders) return
    const id = requestAnimationFrame(() => ordersRef.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(id)
  }, [state, key])

  return (
    <Page title={t('nav.portfolio')} meta={t('trade.meta')} actions={<AlertsButton />}>
      <div className="space-y-4">
        {/* Ayrılan tutarın hangi emirlere ait olduğu Emirler kartında yazar */}
        <AccountCard account={account} onHeldClick={showOrders}>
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

        {/* Telefonda sıra: hisselerin, hisse bul, emirler. lg+ ekranda hisse bul solda sabit kalır. */}
        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
          <div className="min-w-0 lg:col-start-2"><PositionList onTrade={openOrder} /></div>
          <div className="min-w-0 lg:sticky lg:top-28 lg:col-start-1 lg:row-span-2 lg:row-start-1"><StockFinder onPick={(symbol) => openOrder('Buy', symbol)} /></div>
          <div ref={ordersRef} className="min-w-0 lg:col-start-2"><OrderList query={orders} /></div>
        </div>
      </div>
    </Page>
  )
}
