import { Link } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useInstrumentNames, usePositions } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney, formatPct, formatShare, formatSignedMoney, num, pctCls } from '@/lib/format'
import { catOf } from '@/lib/assetColors'
import { headRowCls } from '@/lib/tableStyles'
import { SymbolBadge } from '@/components/SymbolBadge'
import { cn } from '@/lib/utils'

// Sanal hisseler. Maliyet alış komisyonunu içerir; fiyat alınamazsa kâr/zarar yazılmaz.
// Sütunlar ekranın değil kartın genişliğine göre açılır (container query): kart 768px olunca başlık satırı ile fiyat ve
// portföy payı, 896px olunca adet · maliyet. Sütun genişlikleri başlık ile satırda aynıdır. Dar kartta adet, maliyet ve portföy payı adın altında yazar.
// onTrade(yön, hisse): emir penceresini açar.
export default function PositionList({ onTrade }) {
  const { t } = useLanguage()
  const { data: positions = [], isLoading, isError } = usePositions()
  const names = useInstrumentNames('BIST', positions.map((p) => p.symbol))
  const total = positions.reduce((sum, p) => sum + (p.price ?? 0) * p.quantity, 0)

  return (
    <Section title={t('trade.positions')} meta={positions.length > 0 ? positions.length : null} bodyClassName="@container">
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.loadError')}</p>
      ) : positions.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('trade.positionsEmpty')}</p>
      ) : (
        <>
          <div className={cn(headRowCls, 'hidden items-center gap-x-4 whitespace-nowrap px-4 py-2.5 @3xl:flex')} aria-hidden="true">
            <span className="min-w-0 flex-1 basis-32">{t('trade.colStock')}</span>
            <span className="hidden w-28 shrink-0 text-right @4xl:block">{t('trade.colQtyCost')}</span>
            <span className="w-28 shrink-0 text-right">{t('watch.colPrice')}</span>
            <span className="w-28 shrink-0">{t('trade.share')}</span>
            <span className="w-40 shrink-0 text-right">{t('trade.colValue')}</span>
            <span className="w-32 shrink-0" />
          </div>
          <ul className="divide-y divide-border border-t border-border @3xl:border-t-0">
            {positions.map((p) => {
              const value = p.price == null ? null : p.price * p.quantity
              const profit = value == null ? null : value - p.averageCost * p.quantity
              const day = p.price == null || !p.previousClose ? null : (p.price / p.previousClose - 1) * 100
              const share = value == null || total === 0 ? null : (value / total) * 100
              const line = t('trade.positionLine').replace('{n}', num(p.quantity, 0)).replace('{cost}', formatMoney(p.averageCost))
              return (
                <li key={p.symbol} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <Link to={`/market/BIST/${p.symbol}`} className="flex min-h-11 min-w-0 flex-1 basis-32 items-center gap-3 hover:opacity-80">
                    <SymbolBadge symbol={p.symbol} />
                    <span className="min-w-0">
                      <span className="block text-body font-semibold text-foreground">{p.symbol}</span>
                      {names[p.symbol] && <span className="block truncate text-micro text-foreground">{names[p.symbol]}</span>}
                      <span className="tabular block text-micro text-muted-foreground @4xl:sr-only">
                        {line}
                        {share != null && <span className="@3xl:hidden"> · {t('trade.share')} {formatShare(share)}</span>}
                      </span>
                      {p.lockedQuantity > 0 && <span className="tabular block text-micro text-muted-foreground">{t('trade.locked').replace('{n}', num(p.lockedQuantity, 0))}</span>}
                    </span>
                  </Link>
                  <span className="hidden w-28 shrink-0 text-right @4xl:block" aria-hidden="true">
                    <span className="tabular block text-body text-foreground">{num(p.quantity, 0)}</span>
                    <span className="tabular block text-micro text-muted-foreground">{formatMoney(p.averageCost)}</span>
                  </span>
                  <span className="hidden w-28 shrink-0 text-right @3xl:block">
                    <span className="tabular block text-body text-foreground">{formatMoney(p.price)}</span>
                    {day != null && <span className={cn('tabular block text-micro font-semibold', pctCls(day))}><span className="sr-only">{t('trade.today')} </span>{formatPct(day)}</span>}
                  </span>
                  {share != null ? (
                    <span className="hidden w-28 shrink-0 @3xl:block">
                      <span className="tabular block text-micro text-muted-foreground"><span className="sr-only">{t('trade.share')} </span>{formatShare(share)}</span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><span className={cn('block h-full', catOf('Stock').dot)} style={{ width: `${share}%` }} /></span>
                    </span>
                  ) : (
                    // Fiyat yokken de sütun yeri korunur; başlıkla hiza bozulmaz
                    <span className="hidden w-28 shrink-0 @3xl:block" />
                  )}
                  <span className="shrink-0 text-right md:w-40">
                    <span className="tabular block text-body font-semibold text-foreground">{formatMoney(value)}</span>
                    {profit != null && <span className={cn('tabular block text-micro font-semibold', pctCls(profit))}>{formatSignedMoney(profit)} ({formatPct((p.price / p.averageCost - 1) * 100)})</span>}
                  </span>
                  <span className="grid w-full grid-cols-2 gap-2 md:w-32">
                    <Button type="button" variant="outline" className="h-11 md:h-9" onClick={() => onTrade('Buy', p.symbol)} aria-label={`${p.symbol} ${t('trade.buy')}`}>{t('trade.buy')}</Button>
                    <Button type="button" variant="outline" className="h-11 md:h-9" disabled={p.quantity === p.lockedQuantity} onClick={() => onTrade('Sell', p.symbol)} aria-label={`${p.symbol} ${t('trade.sell')}`}>{t('trade.sell')}</Button>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Section>
  )
}
