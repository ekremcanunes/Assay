import { Link } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import AccountSummary from '@/components/wallet/AccountSummary'
import { formatMoney, formatPct, formatSignedMoney, pctCls } from '@/lib/format'
import { cn } from '@/lib/utils'

// Kartın sağındaki kâr/zarar rakamı
export function Figure({ label, value }) {
  return (
    <div>
      <dt className="label text-muted-foreground">{label}</dt>
      <dd className={cn('tabular mt-1 text-figure font-bold', value ? pctCls(value) : 'text-foreground')}>
        {formatSignedMoney(value)}
      </dd>
    </div>
  )
}

// Sanal hesabın değeri ve dağılımı; Portföy ve Genel bakış ortak kullanır.
// account: useAccount sonucu. onHeldClick: "Emirler için ayrılan" etiketi düğme olur. children: sağdaki rakamlar.
export default function AccountCard({ account: a, onHeldClick, children }) {
  const { t } = useLanguage()
  const note = a.gain != null ? (
    <span className="tabular">
      {t('trade.start')} <span className="font-semibold text-foreground">{formatMoney(a.start)}</span>
      {' · '}
      <span className={cn('font-semibold', pctCls(a.gain))}>{formatSignedMoney(a.gain)} ({formatPct((a.gain / a.start) * 100)})</span>
    </span>
  ) : a.total === 0 && !a.isLoading ? (
    <Link to="/wallet" className="inline-flex min-h-11 items-center text-ui font-semibold text-primary hover:underline md:min-h-0">{t('trade.startHint')} →</Link>
  ) : null

  return (
    <AccountSummary
      label={t('trade.total')}
      loading={a.isLoading}
      note={note}
      parts={[
        { key: 'cash', label: t('trade.cash'), value: a.cash, dot: 'bg-cat-cash' },
        { key: 'held', label: t('wallet.heldLabel'), value: a.held, dot: 'bg-cat-other', onClick: onHeldClick },
        { key: 'stocks', label: t('trade.stocks'), value: a.stocks, dot: 'bg-cat-stock' },
      ]}
    >
      {children}
    </AccountSummary>
  )
}
