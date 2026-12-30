import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { assetPath } from '@/lib/assetPath'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAssetTransactions } from '@/hooks/queries'
import PriceChart from './PriceChart'
import { trackPath } from '@/lib/portfolioCategories'
import { splitQuantities } from '@/lib/split'
import { formatDate } from '@/lib/date'
import { formatMoney, formatMoneyRange, formatPct, formatQuantity, formatSignedMoney, pctCls } from '@/lib/format'
import { headRowCls, tdCls, thCls } from '@/lib/tableStyles'
import { cn } from '@/lib/utils'
import { DeltaChip } from '@/components/DeltaChip'
import { Button } from '@/components/ui/button'
import { ArrowDownRight, ArrowUpRight, Plus, Maximize2, Minimize2, X } from 'lucide-react'

// Lot satırı: tür etiketi, rengi ve adet metni. Alış, satış ve bölünme kâr/zarar değildir, nötr renkte durur (IL-04).
const LOT_TYPES = {
  AssetBuy: { label: 'assets.txBuy', cls: 'text-foreground' },
  AssetSell: { label: 'assets.txSell', cls: 'text-foreground' },
  AssetSplit: { label: 'assets.split', cls: 'text-muted-foreground' },
}
const lotQuantity = (lot) => {
  if (lot.type !== 'AssetSplit') return formatQuantity(lot.quantity)
  const { before, after } = splitQuantities(lot)
  return `${formatQuantity(before)} → ${formatQuantity(after)}`
}

function Row({ label, value, valueClass = 'text-foreground' }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={`tabular text-right font-semibold ${valueClass}`}>{value}</span>
    </div>
  )
}

// Varlık türüne göre etiket + TradingView sembolü
function typeConfig(holding, t) {
  switch (holding.assetType) {
    case 'Currency':
      return { qtyLabel: t('assets.amount'), avgLabel: t('assets.buyRate'), priceLabel: t('assets.currentRate') }
    case 'Gold':
      return { qtyLabel: t('assets.grams'), avgLabel: t('assets.avgCost'), priceLabel: t('assets.pricePerGram') }
    default:
      return { qtyLabel: t('assets.quantity'), avgLabel: t('assets.avgCost'), priceLabel: t('assets.currentPrice') }
  }
}

export default function AssetDrawer({ holding, onClose, onSell }) {
  const { t, lang } = useLanguage()
  const navigate = useNavigate()
  const isMarket = !!holding?.isMarketQuote // piyasa modu: sahip olunmayan, sadece izlenen sembol
  const { data: lots = [], isLoading: lotsLoading } = useAssetTransactions(holding?.market, isMarket ? null : holding?.symbol)
  const [expanded, setExpanded] = useState(false)

  const panelRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Panel açıkken arkadaki sayfa kaymaz; odak panele geçer (klavye ve ekran okuyucu panelde başlar)
  useEffect(() => {
    if (!holding) return
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    return () => { root.style.overflow = prev }
  }, [holding])
  useEffect(() => { panelRef.current?.focus() }, [holding, expanded])

  if (!holding) return null

  const cfg = typeConfig(holding, t)
  const native = holding.nativeCurrency || holding.currency
  const price = holding.nativePrice
  const prev = holding.previousClose
  const change = price != null && prev != null ? price - prev : null
  const changePct = change != null && prev ? (change / prev) * 100 : null
  const hasMarketStats = holding.dayHigh != null || holding.week52High != null
  const pl = holding.unrealizedProfitLoss

  // --- İçerik blokları (iki layout da bunları kullanır) ---
  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-display text-head font-bold text-foreground">{holding.symbol}</span>
          <span className="label chip-neutral shrink-0 rounded-sm px-2 py-0.5">{holding.exchange || holding.assetType}</span>
        </div>
        {holding.name && holding.name !== holding.symbol && <div className="mt-0.5 truncate text-body text-foreground">{holding.name}</div>}
      </div>
      <div className="-mr-2 flex shrink-0 items-center">
        {holding.assetType === 'Stock' && ['BIST', 'US'].includes(holding.market) && (
          <Link
            to={assetPath(holding.market, holding.symbol)}
            onClick={onClose}
            className="grid h-11 w-11 place-items-center md:h-10 md:w-10 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label={t('asset.open')}
            title={t('asset.open')}
          >
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
        <button
          onClick={() => setExpanded((v) => !v)}
          className="hidden h-10 w-10 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground md:grid"
          aria-label={expanded ? t('drawer.collapse') : t('drawer.expand')}
          title={expanded ? t('drawer.collapse') : t('drawer.expand')}
        >
          {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <button onClick={onClose} aria-label={t('common.close')} className="grid h-11 w-11 place-items-center md:h-10 md:w-10 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground">
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  )

  const priceBlock = (
    <div className="border-b border-border pb-4">
      {holding.priceAvailable ? (
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="label text-muted-foreground">{cfg.priceLabel}</div>
            <div className="tabular mt-1 text-title font-bold text-foreground">{formatMoney(price, native)}</div>
          </div>
          {change != null && (
            <DeltaChip value={change} size="md" className="mb-1">{formatSignedMoney(change, native)} ({formatPct(changePct)})</DeltaChip>
          )}
        </div>
      ) : (
        <div className="text-warn">{t('assets.priceUnavailable')}</div>
      )}
    </div>
  )

  const statsBlock = holding.priceAvailable && hasMarketStats && (
    <div className="pt-5">
      <h3 className="mb-2 label text-muted-foreground">{t('drawer.marketStats')}</h3>
      <div className="divide-y divide-border border-y border-border">
      <Row label={t('drawer.previousClose')} value={formatMoney(prev, native)} />
      <Row label={t('drawer.dayRange')} value={formatMoneyRange(holding.dayLow, holding.dayHigh, native)} />
      <Row label={t('drawer.week52Range')} value={formatMoneyRange(holding.week52Low, holding.week52High, native)} />
      <Row label={t('drawer.volume')} value={formatQuantity(holding.volume)} />
      </div>
    </div>
  )

  const positionBlock = (
    <div className="pt-5">
      <h3 className="mb-2 label text-muted-foreground">{t('drawer.yourPosition')}</h3>
      <div className="divide-y divide-border border-y border-border">
      <Row label={cfg.qtyLabel} value={formatQuantity(holding.quantity)} />
      <Row label={cfg.avgLabel} value={formatMoney(holding.avgCostBasis, holding.currency)} />
      <Row label={t('assets.currentValue')} value={<>{formatMoney(holding.priceAvailable ? holding.valueInTry : null)}{holding.priceAvailable && holding.currency === 'USD' && holding.priceInUsd != null && <span className="block text-micro font-normal text-muted-foreground">{formatMoney(holding.quantity * holding.priceInUsd, 'USD')}</span>}</>} />
      <Row
        label={t('assets.profitLoss')}
        valueClass={pctCls(pl)}
        value={pl != null
          ? `${formatSignedMoney(pl, holding.currency)}${holding.unrealizedProfitLossPercent != null ? ` (${formatPct(holding.unrealizedProfitLossPercent)})` : ''}`
          : '—'}
      />
      </div>
    </div>
  )

  const lotBlock = (
    <div className="pt-5">
      <h3 className="mb-2 label text-muted-foreground">{t('drawer.lotHistory')}</h3>
      {lotsLoading ? (
        <p className="text-muted-foreground">{t('common.loading')}</p>
      ) : lots.length === 0 ? (
        <p className="text-muted-foreground">{t('drawer.noHistory')}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
        <table className="tabular w-full text-left">
          <thead>
            <tr className={cn(headRowCls, 'border-t-0')}>
              <th className={thCls}>{t('drawer.date')}</th>
              <th className={thCls}>{t('common.type')}</th>
              <th className={cn(thCls, 'text-right')}>{cfg.qtyLabel}</th>
              <th className={cn(thCls, 'text-right')}>{t('assets.price')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lots.map((lot) => (
              <tr key={lot.id}>
                <td className={cn(tdCls, 'whitespace-nowrap')}>{formatDate(lot.date, lang)}</td>
                <td className={cn(tdCls, 'font-semibold', LOT_TYPES[lot.type].cls)}>
                  {t(LOT_TYPES[lot.type].label)}
                </td>
                <td className={cn(tdCls, 'text-right')}>{lotQuantity(lot)}</td>
                <td className={cn(tdCls, 'text-right')}>{formatMoney(lot.unitPrice, lot.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </div>
  )

  const actionBtn = isMarket ? (
    <Button
      size="lg"
      className="w-full"
      onClick={() => navigate(trackPath({ type: holding.assetType, symbol: holding.symbol, market: holding.market, name: holding.name }))}
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      {t('track.add')}
    </Button>
  ) : (
    <Button variant="outline" size="lg" className="w-full" onClick={() => onSell(holding)}>
      <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
      {t('assets.sell')}
    </Button>
  )

  // Grafik — mode değişince yeniden boyutlansın diye key veriyoruz
  const chart = (
    <PriceChart
      market={holding.market}
      symbol={holding.symbol}
      assetType={holding.assetType}
      exchange={holding.exchange}
      height={expanded ? 460 : 300}
      key={expanded ? 'expanded' : 'collapsed'}
    />
  )

  // Panel her zaman sayfa köküne çizilir (portal): atası transform/animasyon taşısa bile
  // `fixed` ekrana göre konumlanır (aksi halde detay sayfalarında liste kutusuna hapsoluyordu).
  // --- GENİŞLETİLMİŞ: tam ekran, iki kolon (bilgi sol, büyük grafik sağ) ---
  if (expanded) {
    return createPortal(
      <div className="fixed inset-0 z-50 bg-veil p-4 md:p-8" onClick={onClose}>
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          className="modal-in mx-auto flex h-full max-w-6xl flex-col rounded-2xl border border-border bg-popover shadow-float outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="border-b border-border px-6 py-5 text-ui">{header}</div>
          <div className="scroll-quiet grid flex-1 grid-cols-1 overflow-y-auto overscroll-contain md:grid-cols-[360px_1fr] md:overflow-hidden">
            <div className="scroll-quiet border-border p-6 text-ui md:overflow-y-auto md:border-r">
              {priceBlock}
              {statsBlock}
              {!isMarket && positionBlock}
              {!isMarket && lotBlock}
              <div className="pt-6">{actionBtn}</div>
            </div>
            <div className="min-h-96 p-6 md:min-h-0">
              <div className="h-full min-h-96 overflow-hidden rounded-xl border border-border md:min-h-0">{chart}</div>
            </div>
          </div>
        </div>
      </div>,
      document.body
    )
  }

  // --- KATLANMIŞ: mobilde alttan sheet, md+ sağ panel ---
  return createPortal(
    <div className="fixed inset-0 z-40 bg-veil backdrop-blur-[1px]" onClick={onClose}>
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className="modal-in scroll-quiet fixed inset-x-0 bottom-0 flex max-h-[92dvh] flex-col justify-between overflow-y-auto overscroll-contain rounded-t-sheet border-t border-border bg-popover px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 text-ui shadow-sheet outline-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-full md:max-w-md md:rounded-none md:border-l md:border-t-0 md:pb-6 md:pt-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-input md:hidden" aria-hidden="true" />
          {header}
          <div className="mt-5">{priceBlock}</div>
          {statsBlock}
          {!isMarket && positionBlock}
          {!isMarket && lotBlock}
          <div className="pt-5">
            <h3 className="mb-2 label text-muted-foreground">{t('drawer.chart')}</h3>
            <div className="h-72 overflow-hidden rounded-xl border border-border">{chart}</div>
          </div>
        </div>
        <div className="pt-6">{actionBtn}</div>
      </div>
    </div>,
    document.body
  )
}
