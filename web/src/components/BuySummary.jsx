import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useQuote } from '@/hooks/queries'
import PriceChart from '@/components/PriceChart'
import WatchButton from '@/components/WatchButton'
import { StockStats } from '@/components/market/StockStats'
import { formatMoney } from '@/lib/format'
import { DeltaChip } from '@/components/DeltaChip'
import { SymbolBadge } from '@/components/SymbolBadge'
import { assetPath } from '@/lib/assetPath'

// Alım sayfası, lg+ sağ sütun: seçili varlığın özeti. Hissede gün/52H istatistikleri de var;
// altın ve dövizde bu veriler gelmediği için yalnız fiyat + grafik (VR-01).
export default function BuySummary({ assetType, market, symbol, name }) {
  const { t } = useLanguage()
  const ready = !!assetType && !!symbol && (assetType !== 'Stock' || !!market)
  const isStock = assetType === 'Stock'
  const { data: q } = useQuote(ready ? market ?? '' : null, ready ? symbol : null)

  if (!ready) {
    return (
      <aside className="hidden lg:block">
        <div className="rounded-xl border border-dashed border-border p-4 text-ui text-muted-foreground">
          {t('buy.summaryHint')}
        </div>
      </aside>
    )
  }

  const currency = q?.nativeCurrency === 'USD' ? 'USD' : 'TRY'
  const price = q ? (q.nativeCurrency === 'USD' ? q.priceInUsd : q.priceInTry) : null
  const changePct = price != null && q?.previousClose ? ((price - q.previousClose) / q.previousClose) * 100 : null

  return (
    // Sabit panel ekrandan uzunsa sayfa değil panel kayar: yükseklik görünür alanla sınırlı.
    <aside className="hidden lg:sticky lg:top-24 lg:block">
      <section className="scroll-quiet max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="label text-muted-foreground">{t('buy.summaryTitle')}</div>
        <div className="mt-3 flex items-center gap-3">
          <SymbolBadge symbol={symbol} assetType={assetType} />
          <div className="min-w-0 flex-1">
            <div className="text-body font-semibold text-foreground">{symbol}</div>
            {name && <div className="truncate text-ui text-foreground">{name}</div>}
          </div>
          <WatchButton assetType={assetType} market={market ?? ''} symbol={symbol} iconOnly className="h-9 w-9" />
          {isStock && ['BIST', 'US'].includes(market) && (
            <Link
              to={assetPath(market, symbol)}
              className="press inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] px-2.5 text-ui font-semibold text-primary hover:bg-primary/10"
            >
              {t('asset.open')} <ArrowUpRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        {price != null && (
          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="tabular text-figure font-bold text-foreground">{formatMoney(price, currency)}</div>
            {changePct != null && <DeltaChip value={changePct} size="md" />}
          </div>
        )}

        <div className="mt-4">
          <PriceChart key={`${assetType}:${market}:${symbol}`} market={market ?? ''} symbol={symbol} assetType={assetType} exchange={market || undefined} height={220} />
        </div>

        {isStock && price != null && <StockStats market={market} symbol={symbol} s={{ ...q, price }} currency={currency} />}
      </section>
    </aside>
  )
}
