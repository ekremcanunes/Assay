import { useLanguage } from '@/contexts/LanguageContext'
import { Page } from '@/components/Page'
import OrderForm from '@/components/trading/OrderForm'
import OrderList from '@/components/trading/OrderList'
import PositionList from '@/components/trading/PositionList'
import Balances from '@/components/wallet/Balances'

// Sanal borsa (/trading): cüzdandaki sanal parayla BIST hissesi alıp satma.
export default function Trading() {
  const { t } = useLanguage()
  return (
    <Page title={t('nav.trading')} meta={t('trade.meta')}>
      <div className="grid max-w-6xl gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-6">
        <OrderForm />
        <div className="min-w-0 space-y-4">
          <Balances />
          <PositionList />
          <OrderList />
        </div>
      </div>
    </Page>
  )
}
