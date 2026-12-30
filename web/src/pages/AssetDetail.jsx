import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useAskSymbol } from '@/contexts/AskContext'
import { useOpenOrder } from '@/contexts/OrderContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { useInstrument, usePositions, usePriceHistory, useQuote } from '@/hooks/queries'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { Page, PrimaryAction } from '@/components/Page'
import PageLoader from '@/components/PageLoader'
import AlertButton from '@/components/AlertButton'
import PriceChart from '@/components/PriceChart'
import WatchButton from '@/components/WatchButton'
import MonthlyReturns from '@/components/market/MonthlyReturns'
import { StockStats } from '@/components/market/StockStats'
import { formatMoney, formatPct, formatSignedMoney, num, pctCls } from '@/lib/format'
import { DeltaChip } from '@/components/DeltaChip'
import { Button } from '@/components/ui/button'
import { rangeChange, rangeHint, rangeLabel } from '@/components/market/rangeChange'
import { Tooltip } from '@/components/ui/tooltip'
import { trackPath } from '@/lib/portfolioCategories'
import { cn } from '@/lib/utils'

// Varlık sayfası (/market/:market/:symbol) — şimdilik hisse (BIST, US).
// Yalnız elimizdeki veri: Yahoo quote + 1 yıllık seri + kullanıcının Portföy'deki pozisyonu (VR-01).
// Portföy'de yalnız BIST hissesi alınır; ABD hissesinde düğme Varlık takibi'ne kayıt açar.
const MARKETS = ['BIST', 'US']

export default function AssetDetail() {
  const { market: rawMarket, symbol: rawSymbol } = useParams()
  const market = rawMarket?.toUpperCase()
  const symbol = rawSymbol?.toUpperCase()
  useAskSymbol(market === 'BIST' ? symbol : null)
  const supported = MARKETS.includes(market)
  const { t } = useLanguage()
  const navigate = useNavigate()
  const openOrder = useOpenOrder()
  const wide = useMediaQuery('(min-width: 48rem)') // md

  const quote = useQuote(supported ? market : null, supported ? symbol : null)
  const instrument = useInstrument(supported ? market : null, supported ? symbol : null)
  // Grafik aralığı burada tutulur: başlıktaki değişim aynı aralığa göre hesaplanır.
  // Sorgu anahtarı PriceChart'ınkiyle aynı, ek istek gitmez.
  const [range, setRange] = useState('1mo')
  const { data: rangeHistory } = usePriceHistory(market, supported ? symbol : null, 'Stock', range)
  const { data: positions = [] } = usePositions()

  if (supported && (quote.isLoading || instrument.isLoading)) return <PageLoader />
  if (!supported || (!quote.data && !instrument.data)) return <NotFound t={t} />

  const q = quote.data
  const info = instrument.data
  const currency = q?.nativeCurrency || info?.currency || 'TRY'
  const price = q ? (q.nativeCurrency === 'USD' ? q.priceInUsd : q.priceInTry) : null
  const rc = rangeChange(range, price, q?.previousClose, rangeHistory?.previousClose)
  const exchange = info?.exchange || q?.exchange || market
  const tradable = market === 'BIST'
  const position = tradable ? positions.find((p) => p.symbol === symbol) : null
  const value = position?.price == null ? null : position.price * position.quantity
  const profit = value == null ? null : value - position.averageCost * position.quantity
  const buy = () => (tradable ? openOrder('Buy', symbol) : navigate(trackPath({ type: 'Stock', symbol, market, name: info?.name })))
  const buyLabel = t(tradable ? 'trade.buy' : 'track.add')

  return (
    <Page
      back={{ label: t('nav.market'), onClick: () => (window.history.length > 1 ? navigate(-1) : navigate('/market')) }}
      title={symbol}
      // Borsa, para birimi ve tür başlığın üstünde değil, şirket adının altında etiket olarak (DESIGN.md TP-10)
      meta={
        <>
          {info?.name && <div className="truncate text-foreground">{info.name}</div>}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Tag>{exchange}</Tag>
            <Tag>{currency}</Tag>
            <Tag>{t('assets.stock')}</Tag>
            {position && (
              <Tag>
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                {t('asset.inPortfolio')}
              </Tag>
            )}
          </div>
        </>
      }
      // Mobilde eylemler alttaki sabit çubukta; başlıkta boş kutu yer kaplamasın diye yalnız md+ verilir
      actions={wide && (
        <div className="flex items-center gap-2">
          <WatchButton assetType="Stock" market={market} symbol={symbol} />
          <AlertButton instrument={{ assetType: 'Stock', market, symbol }} />
          <PrimaryAction onClick={buy}><Plus className="h-4 w-4" />{buyLabel}</PrimaryAction>
        </div>
      )}
    >
      {/* Mobil: eylemler alt çubuğun hemen üstünde sabit (MB-06); md+ başlıkta */}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:hidden">
        <WatchButton assetType="Stock" market={market} symbol={symbol} iconOnly />
        <AlertButton instrument={{ assetType: 'Stock', market, symbol }} iconOnly />
        <Button size="lg" className="min-w-0 flex-1 px-3" onClick={buy}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {buyLabel}
        </Button>
      </div>
      {/* Sağ sütun yalnız pozisyon kartı için; pozisyon yoksa grafik tam genişlik */}
      <div className={cn('grid gap-4 pb-24 md:pb-0', position && 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        <div className="min-w-0 space-y-4">
          <section className="rounded-xl border border-border bg-card p-4 shadow-card">
            {price != null ? (
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="tabular text-title font-bold text-foreground">{formatMoney(price, currency)}</div>
                  {q.previousClose != null && (
                    <div className="text-micro text-muted-foreground">
                      {t('market.prevClose')} <span className="tabular font-semibold text-foreground">{formatMoney(q.previousClose, currency)}</span>
                    </div>
                  )}
                </div>
                {rc && (
                  // Etiket görünür (dokunmatikte ipucu açılmaz); ipucu tabanı söyler.
                  <Tooltip content={rangeHint(t, rc, currency)}>
                    <div tabIndex={0} className="flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                      <span className="text-micro text-muted-foreground">{rangeLabel(t, rc)}</span>
                      <span className={cn('tabular text-ui font-semibold', pctCls(rc.change))}>
                        {formatSignedMoney(rc.change, currency)}
                      </span>
                      <DeltaChip value={rc.changePct} size="md" />
                    </div>
                  </Tooltip>
                )}
              </div>
            ) : (
              <p className="text-ui text-muted-foreground">{t('asset.noPrice')}</p>
            )}
            <div className="mt-4">
              <PriceChart key={`${market}:${symbol}`} market={market} symbol={symbol} assetType="Stock" exchange={market} height={320} range={range} onRangeChange={setRange} />
            </div>
            {price != null && <StockStats market={market} symbol={symbol} s={{ ...q, price }} currency={currency} />}
          </section>
          <MonthlyReturns market={market} symbol={symbol} assetType="Stock" />
        </div>

        {position && (
          <aside className="min-w-0 space-y-4">
            <section className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="label text-muted-foreground">{t('asset.inPortfolio')}</div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                <Stat label={t('assets.quantity')} value={num(position.quantity, 0)} />
                <Stat label={t('assets.avgCost')} value={formatMoney(position.averageCost)} />
                <Stat label={t('assets.currentValue')} value={formatMoney(value)} />
                <Stat
                  label={t('assets.profitLoss')}
                  value={formatSignedMoney(profit)}
                  sub={profit == null ? null : formatPct((position.price / position.averageCost - 1) * 100)}
                  tone={pctCls(profit)}
                />
              </div>
              <Link to="/portfolio" className="mt-4 inline-flex min-h-11 items-center text-ui font-semibold text-primary hover:underline">
                {t('asset.openPortfolio')} →
              </Link>
            </section>
          </aside>
        )}
      </div>
    </Page>
  )
}

function Stat({ label, value, sub, tone }) {
  return (
    <div className="min-w-0">
      <div className="text-micro text-muted-foreground">{label}</div>
      <div className={cn('tabular truncate text-body font-semibold text-foreground', tone)}>{value}</div>
      {sub && <div className={cn('tabular text-micro', tone ? `font-semibold ${tone}` : 'text-muted-foreground')}>{sub}</div>}
    </div>
  )
}

function Tag({ children }) {
  return <span className="label chip-neutral inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5">{children}</span>
}

function NotFound({ t }) {
  return (
    <Page title={t('asset.notFound')}>
      <div className="max-w-md rounded-xl border border-border bg-card p-4 shadow-card">
        <p className="text-body text-foreground">{t('asset.notFoundText')}</p>
        <Link to="/market" className="mt-4 inline-flex min-h-11 items-center text-ui font-semibold text-primary hover:underline">
          ← {t('nav.market')}
        </Link>
      </div>
    </Page>
  )
}
