import { useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useRiskReturn } from '@/hooks/queries'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { Skeleton } from '@/components/ui/skeleton'
import { niceScale, placeLabels } from '@/lib/riskMap'
import { cn } from '@/lib/utils'
import { formatPct, formatShare, num, pctCls } from '@/lib/format'

// Risk haritası (BIST 30): yatay eksen yıllık oynaklık, dikey eksen 1 yıllık getiri. Noktaya tıklamak hisseyi açar.
// Çakışan etiket yazılmaz; ad imleçle, odakla ya da seçimle üstteki satırda görünür.
export default function RiskMap({ stocks, isSelected, onOpen }) {
  const { t } = useLanguage()
  const wide = useMediaQuery('(min-width: 48rem)')
  const { data = [], isLoading } = useRiskReturn()
  const [active, setActive] = useState(null)
  const { points, xTicks, yTicks, zero } = useMemo(() => {
    const x = niceScale(data.map((d) => d.volatilityPercent))
    const y = niceScale([0, ...data.map((d) => d.returnPercent)])
    const placed = data.map((d) => ({ ...d, left: x.at(d.volatilityPercent) * 100, top: (1 - y.at(d.returnPercent)) * 100 }))
    return {
      points: placeLabels(placed, wide ? { w: 8, h: 6 } : { w: 17, h: 6 }),
      xTicks: x.ticks.map((v) => [v, x.at(v) * 100]),
      yTicks: y.ticks.map((v) => [v, (1 - y.at(v)) * 100]),
      zero: (1 - y.at(0)) * 100,
    }
  }, [data, wide])

  if (isLoading) return <div className="border-t border-border p-4"><Skeleton className="h-96 w-full" /></div>
  if (points.length === 0) return <p className="border-t border-border p-4 text-ui text-muted-foreground">{t('chart.noData')}</p>

  const shown = points.find((p) => p.symbol === active) ?? points.find((p) => isSelected(p))
  const open = (p) => {
    const stock = stocks.find((s) => s.symbol === p.symbol)
    if (stock) onOpen(stock)
  }

  return (
    <div className="border-t border-border p-4">
      <p className="tabular min-h-10 text-ui text-foreground md:min-h-5">
        {shown ? (
          <>
            <b className="font-bold">{shown.symbol}</b> · {t('risk.return')} <span className={cn('font-semibold', pctCls(shown.returnPercent))}>{formatPct(shown.returnPercent)}</span> · {t('risk.volatility')} <span className="font-semibold">{formatShare(shown.volatilityPercent)}</span>
          </>
        ) : <span className="text-muted-foreground">{t('risk.hint')}</span>}
      </p>
      <div className="mt-2 text-micro text-muted-foreground">↑ {t('risk.return')}</div>
      <div className="relative ml-10 mt-1 h-80 border-b border-l border-border md:h-96">
        {yTicks.map(([v, top]) => (
          <span key={v} className="absolute inset-x-0 border-t border-border" style={{ top: `${top}%` }} aria-hidden="true">
            <span className="tabular absolute -left-10 w-9 -translate-y-1/2 text-right text-micro text-muted-foreground">{num(v, 0)}</span>
          </span>
        ))}
        <span className="absolute inset-x-0 border-t border-muted-foreground/60" style={{ top: `${zero}%` }} aria-hidden="true" />
        {points.map((p) => (
          <button
            key={p.symbol}
            type="button"
            onClick={() => open(p)}
            onMouseEnter={() => setActive(p.symbol)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(p.symbol)}
            onBlur={() => setActive(null)}
            aria-label={`${p.symbol}, ${t('risk.return')} ${formatPct(p.returnPercent)}, ${t('risk.volatility')} ${formatShare(p.volatilityPercent)}`}
            className={cn('absolute grid h-11 w-11 md:h-8 md:w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-ring', shown?.symbol === p.symbol && 'z-10')}
            style={{ left: `${p.left}%`, top: `${p.top}%` }}
          >
            <i className={cn('h-2.5 w-2.5 rounded-full border-2 border-card bg-clip-content', p.returnPercent >= 0 ? 'bg-up' : 'bg-down', shown?.symbol === p.symbol ? 'h-4 w-4 border-foreground' : 'box-content')} />
            {(p.labeled || shown?.symbol === p.symbol) && (
              <span className={cn('pointer-events-none absolute top-7.5 md:top-6 text-micro font-semibold text-foreground', shown?.symbol === p.symbol && 'rounded-sm bg-popover px-1')}>{p.symbol}</span>
            )}
          </button>
        ))}
      </div>
      <div className="relative ml-10 mt-1 h-5 text-micro text-muted-foreground" aria-hidden="true">
        {xTicks.map(([v, left]) => <span key={v} className="tabular absolute -translate-x-1/2" style={{ left: `${left}%` }}>{num(v, 0)}</span>)}
      </div>
      <div className="text-right text-micro text-muted-foreground">{t('risk.volatility')} →</div>
      <p className="mt-3 text-micro text-muted-foreground">{t('risk.note')}</p>
    </div>
  )
}
