import { Link } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useOpenOrder } from '@/contexts/OrderContext'
import { assetPath } from '@/lib/assetPath'
import { ArrowUpRight, Plus } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import { formatMoney } from '@/lib/format'
import { DeltaChip } from '@/components/DeltaChip'
import { SymbolBadge } from '@/components/SymbolBadge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { rangeChange, rangeHint, rangeLabel } from './rangeChange'
import { StockStats } from './StockStats'

// Piyasa: seçili endeks (BIST 30 / BIST 100) hissesinin özeti. lg+ ekranda Öne çıkanların üstünde yatay kart,
// daha dar ekranda aynı içerik pencerededir (onClose verilirse).
// Hiç bilmeyen biri için: rakam + kısa açıklama. Grafik yoktur, hissenin sayfasındadır.
// indexLabel: hacim sırasının hangi listede olduğu ("BIST 30").
export default function StockDetail({ stock: s, volumeRank, indexLabel, onClose }) {
  const { t } = useLanguage()
  const openOrder = useOpenOrder()
  const rc = rangeChange('1d', s.price, s.previousClose)

  const buy = (className) => (
    <Button
      type="button"
      className={className}
      // Telefonda bu kart da penceredir; önce o kapanır, iki pencere üst üste kalmaz
      onClick={() => { onClose?.(); openOrder('Buy', s.symbol) }}
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      {t('trade.buy')}
    </Button>
  )

  const content = (
    <>
      <div className="flex items-center gap-3">
        <SymbolBadge symbol={s.symbol} />
        <div className="min-w-0 flex-1">
          <h2 className="text-figure font-bold text-foreground">{s.symbol}</h2>
          <div className="truncate text-ui text-foreground">{s.name}</div>
        </div>
        <Link
          to={assetPath('BIST', s.symbol)}
          className="press inline-flex h-11 shrink-0 items-center gap-1 rounded-[10px] px-2.5 text-ui font-semibold text-primary hover:bg-primary/10 lg:h-9"
        >
          {t('asset.open')} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        {!onClose && buy('h-9 shrink-0')}
      </div>

      <StockStats
        market="BIST"
        symbol={s.symbol}
        s={s}
        volumeRank={volumeRank}
        rankIndex={indexLabel}
        lead={
          <div>
            <div className="tabular text-title font-bold text-foreground">{formatMoney(s.price)}</div>
            {rc && (
              // Etiket görünür (dokunmatikte ipucu açılmaz); ipucu tabanı söyler.
              <Tooltip content={rangeHint(t, rc, 'TRY')}>
                <div tabIndex={0} className="mt-1 inline-flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <DeltaChip value={rc.changePct} size="md" />
                  <span className="text-micro text-muted-foreground">{rangeLabel(t, rc)}</span>
                </div>
              </Tooltip>
            )}
            {s.previousClose != null && (
              <div className="mt-1 text-micro text-muted-foreground">
                {t('market.prevClose')} <span className="tabular font-semibold text-foreground">{formatMoney(s.previousClose)}</span>
              </div>
            )}
          </div>
        }
      />
    </>
  )

  if (onClose) return <Modal open onClose={onClose} label={s.symbol} maxWidth="max-w-xl">{content}{buy('mt-6 h-12 w-full text-body')}</Modal>
  return <section className="rounded-xl border border-border bg-card p-4 shadow-card">{content}</section>
}
