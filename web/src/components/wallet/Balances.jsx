import { useLanguage } from '@/contexts/LanguageContext'
import { useWallet } from '@/hooks/queries'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney } from '@/lib/format'

const CURRENCIES = ['TRY', 'USD']

// Cüzdan bakiyeleri: kullanılabilir tutar, altında alış emirleri için ayrılan para.
export default function Balances() {
  const { t } = useLanguage()
  const { data, isLoading, isError } = useWallet()

  if (isError) return <p className="text-ui text-muted-foreground">{t('wallet.loadError')}</p>
  return (
    <dl className="grid grid-cols-2 gap-4">
      {CURRENCIES.map((currency) => {
        const balance = data?.find((b) => b.currency === currency)
        return (
          <div key={currency} className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-card">
            <dt className="label text-muted-foreground">{t(`wallet.balance${currency}`)}</dt>
            <dd className="mt-1">
              {isLoading ? <Skeleton className="h-8 w-28" /> : (
                <>
                  <span className="tabular block break-words text-figure font-bold text-foreground md:text-title">{formatMoney(balance?.available, currency)}</span>
                  {balance?.held > 0 && (
                    <span className="tabular mt-1 block text-micro text-muted-foreground">
                      {t('wallet.held').replace('{amount}', formatMoney(balance.held, currency))}
                    </span>
                  )}
                </>
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
