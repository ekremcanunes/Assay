import { Link } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useUsdRate, useWallet } from '@/hooks/queries'
import { Page } from '@/components/Page'
import AccountSummary from '@/components/wallet/AccountSummary'
import DepositForm from '@/components/wallet/DepositForm'
import DepositList from '@/components/wallet/DepositList'
import FxForm from '@/components/wallet/FxForm'
import MovementList from '@/components/wallet/MovementList'
import { formatMoney } from '@/lib/format'

// Sanal cüzdan (/wallet): bakiye, para yükleme, TL ↔ dolar çevirme ve hareketler.
export default function Wallet() {
  const { t } = useLanguage()
  const { data: wallet, isLoading } = useWallet()
  const usdRate = useUsdRate()
  const lira = wallet?.find((b) => b.currency === 'TRY')
  const dollar = wallet?.find((b) => b.currency === 'USD')
  const dollars = dollar?.available ?? 0

  return (
    <Page title={t('nav.wallet')} meta={t('wallet.meta')}>
      <div className="max-w-screen-2xl space-y-4">
        <AccountSummary
          label={t('wallet.total')}
          loading={isLoading}
          note={dollars > 0 && usdRate ? t('wallet.totalNote') : null}
          parts={[
            { key: 'try', label: t('wallet.lira'), value: wallet ? lira?.available ?? 0 : null, dot: 'bg-cat-cash' },
            { key: 'held', label: t('wallet.heldLabel'), value: wallet ? lira?.held ?? 0 : null, dot: 'bg-cat-other' },
            // Kur gelmediyse dolar TL'ye çevrilemez; toplam da yazılmaz
            { key: 'usd', label: t('wallet.dollar'), value: !wallet ? null : dollars === 0 ? 0 : usdRate ? dollars * usdRate : null, text: formatMoney(dollars, 'USD'), dot: 'bg-cat-fx' },
          ]}
        >
          <Link to="/trading" className="inline-flex min-h-11 items-center text-ui font-semibold text-primary hover:underline">{t('wallet.goTrade')} →</Link>
        </AccountSummary>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div className="min-w-0 space-y-4 lg:order-last">
            <DepositForm />
            <FxForm />
          </div>
          <div className="min-w-0 space-y-4">
            <DepositList />
            <MovementList />
          </div>
        </div>
      </div>
    </Page>
  )
}
