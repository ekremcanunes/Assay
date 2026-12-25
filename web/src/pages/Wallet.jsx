import { useLanguage } from '@/contexts/LanguageContext'
import { Page } from '@/components/Page'
import Balances from '@/components/wallet/Balances'
import DepositForm from '@/components/wallet/DepositForm'
import DepositList from '@/components/wallet/DepositList'
import FxForm from '@/components/wallet/FxForm'
import MovementList from '@/components/wallet/MovementList'

// Sanal cüzdan (/wallet): bakiye, para yükleme, TL ↔ dolar çevirme ve hareketler.
export default function Wallet() {
  const { t } = useLanguage()
  return (
    <Page title={t('nav.wallet')} meta={t('wallet.meta')}>
      <div className="grid max-w-6xl gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="min-w-0 space-y-4">
          <DepositForm />
          <FxForm />
        </div>
        {/* Mobilde sıra: bakiye, formlar, listeler. "contents" sütunu açar, öğeleri ızgaraya tek tek yerleşir */}
        <div className="contents min-w-0 lg:block lg:space-y-4">
          <div className="order-first min-w-0"><Balances /></div>
          <DepositList />
          <MovementList />
        </div>
      </div>
    </Page>
  )
}
