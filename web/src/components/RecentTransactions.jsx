import { useLanguage } from '@/contexts/LanguageContext'
import { useRecentTransactions } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { splitQuantities } from '@/lib/split'
import { formatMoney, formatQuantity } from '@/lib/format'
import { formatDate } from '@/lib/date'

const TX_LABELS = { AssetBuy: 'overview.txBuy', AssetSell: 'overview.txSell', AssetSplit: 'overview.txSplit' }
const splitText = (tx) => {
  const { before, after } = splitQuantities(tx)
  return `${formatQuantity(before)} → ${formatQuantity(after)}`
}

// Varlık takibi'ndeki son işlemler: en yeni 5 alış, satış ve bölünme
export default function RecentTransactions() {
  const { t, lang } = useLanguage()
  const { data: items = [], isLoading } = useRecentTransactions(5)

  return (
    <Section title={t('overview.recent')}>
      <div className="px-4 pb-2">
        {isLoading ? (
          <Skeleton className="mb-2 h-40 w-full" />
        ) : items.length === 0 ? (
          <p className="pb-2 text-ui text-muted-foreground">{t('overview.noTx')}</p>
        ) : (
          items.map((tx) => (
            <div key={tx.id} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
              <div className="min-w-0">
                <div className="truncate text-ui font-semibold text-foreground">
                  {t(TX_LABELS[tx.type]).replace('{symbol}', tx.symbol ?? '')}
                </div>
                <div className="tabular truncate text-micro text-muted-foreground">
                  {formatDate(tx.date, lang, 'short')}
                  {tx.quantity != null && tx.unitPrice != null && ` · ${formatQuantity(tx.quantity)} × ${formatMoney(tx.unitPrice, tx.currency)}`}
                  {tx.type === 'AssetSplit' && ` · ${splitText(tx)}`}
                </div>
              </div>
              {/* Bölünmede para hareketi yok, tutar yazılmaz */}
              {tx.type !== 'AssetSplit' && (
                <div className="tabular shrink-0 text-ui font-semibold text-foreground">{formatMoney(tx.amount, tx.currency)}</div>
              )}
            </div>
          ))
        )}
      </div>
    </Section>
  )
}
