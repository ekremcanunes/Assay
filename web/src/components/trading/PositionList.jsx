import { Link } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { usePositions } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney, formatPct, formatShare, formatSignedMoney, num, pctCls } from '@/lib/format'
import { catOf } from '@/lib/assetColors'
import { SymbolBadge } from '@/components/SymbolBadge'
import { cn } from '@/lib/utils'

// Sanal hisseler. Maliyet alış komisyonunu içerir; fiyat alınamazsa kâr/zarar yazılmaz.
// onTrade(yön, hisse): emir formunu doldurur.
export default function PositionList({ onTrade }) {
  const { t } = useLanguage()
  const { data: positions = [], isLoading, isError } = usePositions()
  const total = positions.reduce((sum, p) => sum + (p.price ?? 0) * p.quantity, 0)

  return (
    <Section title={t('trade.positions')} meta={positions.length > 0 ? positions.length : null}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.loadError')}</p>
      ) : positions.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.positionsEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {positions.map((p) => {
            const value = p.price == null ? null : p.price * p.quantity
            const profit = value == null ? null : value - p.averageCost * p.quantity
            const day = p.price == null || !p.previousClose ? null : (p.price / p.previousClose - 1) * 100
            const share = value == null || total === 0 ? null : (value / total) * 100
            return (
              <li key={p.symbol} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <Link to={`/market/BIST/${p.symbol}`} className="flex min-h-11 min-w-0 flex-1 basis-32 items-center gap-3 hover:opacity-80">
                  <SymbolBadge symbol={p.symbol} />
                  <span className="min-w-0">
                    <span className="block text-body font-semibold text-foreground">{p.symbol}</span>
                    <span className="tabular block text-micro text-muted-foreground">{t('trade.positionLine').replace('{n}', num(p.quantity, 0)).replace('{cost}', formatMoney(p.averageCost))}</span>
                    {p.lockedQuantity > 0 && <span className="tabular block text-micro text-muted-foreground">{t('trade.locked').replace('{n}', num(p.lockedQuantity, 0))}</span>}
                  </span>
                </Link>
                <span className="hidden w-28 shrink-0 text-right xl:block">
                  <span className="tabular block text-body text-foreground">{formatMoney(p.price)}</span>
                  {day != null && <span className="tabular block text-micro text-muted-foreground">{t('trade.today')} <span className={cn('font-semibold', pctCls(day))}>{formatPct(day)}</span></span>}
                </span>
                {share != null && (
                  <span className="hidden w-24 shrink-0 xl:block">
                    <span className="tabular block text-micro text-muted-foreground">{t('trade.share')} {formatShare(share)}</span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><span className={cn('block h-full', catOf('Stock').dot)} style={{ width: `${share}%` }} /></span>
                  </span>
                )}
                <span className="shrink-0 text-right md:w-40">
                  <span className="tabular block text-body font-semibold text-foreground">{formatMoney(value)}</span>
                  {profit != null && <span className={cn('tabular block text-micro font-semibold', pctCls(profit))}>{formatSignedMoney(profit)} ({formatPct((p.price / p.averageCost - 1) * 100)})</span>}
                </span>
                <span className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto">
                  <Button type="button" variant="outline" className="h-11 md:h-9" onClick={() => onTrade('Buy', p.symbol)} aria-label={`${p.symbol} ${t('trade.buy')}`}>{t('trade.buy')}</Button>
                  <Button type="button" variant="outline" className="h-11 md:h-9" disabled={p.quantity === p.lockedQuantity} onClick={() => onTrade('Sell', p.symbol)} aria-label={`${p.symbol} ${t('trade.sell')}`}>{t('trade.sell')}</Button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
