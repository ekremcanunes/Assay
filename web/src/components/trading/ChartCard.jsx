import { useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useInstrument, useMarketOverview, usePriceHistory, useQuote } from '@/hooks/queries'
import AlertButton from '@/components/AlertButton'
import PriceChart from '@/components/PriceChart'
import { Section } from '@/components/Section'
import { num, pct } from '@/components/market/marketFormat'
import { rangeChange, rangeLabel } from '@/components/market/rangeChange'
import { cn } from '@/lib/utils'

// Emir formunda seçili hissenin grafiği; seçim yokken BIST 100.
export default function ChartCard({ symbol }) {
  const { t } = useLanguage()
  const [range, setRange] = useState('1mo')
  const shown = symbol ?? 'XU100'
  const { data: quote } = useQuote('BIST', symbol)
  const { data: info } = useInstrument('BIST', symbol)
  const { data: market } = useMarketOverview()
  const { data: history } = usePriceHistory('BIST', shown, 'Stock', range)
  const index = market?.indices?.find((i) => i.symbol === 'XU100.IS')

  const price = symbol ? quote?.priceInTry : index?.price
  const change = rangeChange(range, price, symbol ? quote?.previousClose : index?.previousClose, history?.previousClose)

  return (
    <Section title={symbol ?? 'BIST 100'} bodyClassName="px-4 pb-4"
      action={symbol && <AlertButton instrument={{ assetType: 'Stock', market: 'BIST', symbol }} className="h-11 md:h-9" />}
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <p className="min-w-0 text-ui text-foreground">{symbol ? info?.name : t('trade.chartHint')}</p>
        {price != null && (
          <div className="flex items-center gap-3">
            <span className="tabular text-title font-bold text-foreground">{num(price)}{symbol && ' ₺'}</span>
            {change && (
              <span className="flex items-center gap-2">
                <span className={cn('tabular rounded-sm px-2 py-0.5 text-ui font-semibold', change.change >= 0 ? 'chip-up' : 'chip-down')}>{pct(change.changePct)}</span>
                <span className="text-micro text-muted-foreground">{rangeLabel(t, change)}</span>
              </span>
            )}
          </div>
        )}
      </div>
      <PriceChart key={shown} market="BIST" symbol={shown} assetType="Stock" exchange="BIST" height={260} range={range} onRangeChange={setRange} />
    </Section>
  )
}
