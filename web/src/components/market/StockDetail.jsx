import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { usePriceHistory } from '@/hooks/queries'
import PriceChart from '@/components/PriceChart'
import { buyPath } from '@/lib/portfolioCategories'
import { assetPath } from '@/lib/assetPath'
import { cn } from '@/lib/utils'
import { ArrowUpRight, Plus } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import { formatMoney, formatSignedMoney } from '@/lib/format'
import { DeltaChip } from '@/components/DeltaChip'
import { SymbolBadge } from '@/components/SymbolBadge'
import { Button } from '@/components/ui/button'
import { rangeChange, rangeHint, rangeLabel } from './rangeChange'
import { StockStats } from './StockStats'

// Masaüstü Piyasa: seçili endeks (BIST 30 / BIST 100) hissesinin sağda sabit duran paneli.
// Hiç bilmeyen biri için: rakam + düz cümle. Yalnız mevcut veri (Yahoo quote + 1 yıllık seri).
// indexLabel: hacim sırasının hangi listede olduğu ("BIST 30").
export default function StockDetail({ stock: s, volumeRank, indexLabel, className }) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  // Grafik aralığı burada tutulur: üstteki değişim aynı aralığa göre hesaplanır (sorgu PriceChart'la ortak).
  const [range, setRange] = useState('1mo')
  const { data: rangeHistory } = usePriceHistory('BIST', s.symbol, 'Stock', range)
  const rc = rangeChange(range, s.price, s.previousClose, rangeHistory?.previousClose)
  const up = (rc?.change ?? 0) >= 0

  return (
    <aside className={cn('rounded-xl border border-border bg-card p-4 shadow-card', className)}>
      <div className="flex items-center gap-3">
        <SymbolBadge symbol={s.symbol} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-figure font-bold text-foreground">{s.symbol}</span>
            <span className="label chip-neutral rounded-sm px-1.5 py-0.5">BIST</span>
          </div>
          <div className="truncate text-ui text-foreground">{s.name}</div>
        </div>
        <Link
          to={assetPath('BIST', s.symbol)}
          className="press inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] px-2.5 text-ui font-semibold text-primary hover:bg-primary/10"
        >
          {t('asset.open')} <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div>
          <div className="tabular text-title font-bold text-foreground">{formatMoney(s.price)}</div>
          <div className="text-micro text-muted-foreground">
            {s.previousClose != null && <>{t('market.prevClose')} <span className="tabular font-semibold text-foreground">{formatMoney(s.previousClose)}</span></>}
          </div>
        </div>
        {rc && (
          // Etiket görünür (dokunmatikte ipucu açılmaz); ipucu tabanı söyler.
          <Tooltip content={rangeHint(t, rc, 'TRY')}>
            <div tabIndex={0} className="flex flex-col items-end gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <span className="text-micro text-muted-foreground">{rangeLabel(t, rc)}</span>
              <DeltaChip value={rc.changePct} size="md" />
              <span className={cn('tabular text-micro font-semibold', up ? 'text-up' : 'text-down')}>
                {formatSignedMoney(rc.change)}
              </span>
            </div>
          </Tooltip>
        )}
      </div>

      <div className="mt-4">
        <PriceChart key={s.symbol} market="BIST" symbol={s.symbol} assetType="Stock" exchange="BIST" height={200} range={range} onRangeChange={setRange} />
      </div>

      <StockStats market="BIST" symbol={s.symbol} s={s} volumeRank={volumeRank} rankIndex={indexLabel} />

      <Button
        type="button"
        size="lg"
        className="mt-4 w-full"
        onClick={() => navigate(buyPath({ type: 'Stock', symbol: s.symbol, market: 'BIST', name: s.name }))}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('assets.buy')}
      </Button>
    </aside>
  )
}
