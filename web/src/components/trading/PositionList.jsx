import { Link } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { usePositions } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { num, pctCls } from '@/components/market/marketFormat'
import { catOf } from '@/lib/assetColors'
import { formatMoney, formatPct } from '@/lib/format'
import { cn } from '@/lib/utils'

// Sanal hisseler. Maliyet alış komisyonunu içerir; fiyat alınamazsa kâr/zarar yazılmaz.
export default function PositionList() {
  const { t } = useLanguage()
  const { data: positions = [], isLoading, isError } = usePositions()
  const cat = catOf('Stock')

  return (
    <Section title={t('trade.positions')}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.loadError')}</p>
      ) : positions.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.positionsEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {positions.map((p) => {
            const profit = p.price == null ? null : (p.price - p.averageCost) * p.quantity
            return (
              <li key={p.symbol}>
                <Link to={`/market/BIST/${p.symbol}`} className="flex min-h-[64px] items-center gap-3 px-4 py-2 hover:bg-secondary">
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ui font-bold', cat.tint, cat.text)}>{p.symbol.slice(0, 2)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-foreground">{p.symbol}</span>
                    <span className="tabular block text-micro text-muted-foreground">
                      {t('trade.positionLine').replace('{n}', num(p.quantity, 0)).replace('{cost}', formatMoney(p.averageCost))}
                      {p.lockedQuantity > 0 && ` · ${t('trade.locked').replace('{n}', num(p.lockedQuantity, 0))}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="tabular block text-body font-semibold text-foreground">{p.price == null ? '—' : formatMoney(p.price * p.quantity)}</span>
                    {profit != null && (
                      <span className={cn('tabular block text-micro font-semibold', pctCls(profit))}>
                        {profit >= 0 ? '+' : '−'}{formatMoney(Math.abs(profit))} ({formatPct((p.price / p.averageCost - 1) * 100)})
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
