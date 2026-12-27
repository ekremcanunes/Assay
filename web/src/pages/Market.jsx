import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useMarketOverview, useIndexStocks } from '@/hooks/queries'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { Skeleton } from '@/components/ui/skeleton'
import { Page, PageTab } from '@/components/Page'
import AlertsButton from '@/components/AlertsButton'
import StockPanel from '@/components/market/StockPanel'
import StockDetail from '@/components/market/StockDetail'
import GoldFxPanel from '@/components/market/GoldFxPanel'
import ComparePanel from '@/components/market/ComparePanel'
import WorldPanel from '@/components/market/WorldPanel'
import WatchlistPanel from '@/components/market/WatchlistPanel'
import { formatMoney, formatPct, num, pctCls } from '@/lib/format'
import { sessionOf, formatAsOf } from '@/lib/marketSession'

// Başlıktaki mini gösterge (md+)
function Ticker({ label, quote, money = false }) {
  if (!quote) return null
  return (
    <span className="chip-neutral tabular hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-micro md:inline-flex">
      <span className="font-medium">{label}</span>
      <span className="font-semibold text-foreground">{money ? formatMoney(quote.price) : num(quote.price)}</span>
      <span className={`font-semibold ${pctCls(quote.changePercent)}`}>{formatPct(quote.changePercent)}</span>
    </span>
  )
}

// Borsa sekmesindeki endeks segmenti. Kod, backend'deki IndexConstituents.IndexCode ile aynıdır.
const INDEXES = { XU030: 'BIST 30', XU100: 'BIST 100' }

// Piyasa: beş sekme (BIST · Altın & Döviz · Dünya · İzleme listesi · Karşılaştır), seçili sekme adreste
// (?tab=goldfx|world|watch|compare) — yenileyince aynısı açılır.
// NASDAQ/NYSE sekmeleri kaldırıldı (ücretsiz ABD listesi kaynağı yok); ABD hisse sayfası ve izleme çalışır.
// Borsa'da endeks segmenti (BIST 30 · BIST 100) de adreste (?index=xu100); BIST 30 piyasa özetiyle gelir,
// BIST 100 yalnız seçilince ayrı istekle yüklenir.
// Borsa'da lg+ ekranda sağda seçili hissenin sabit paneli; ilk açılışta en çok yükselen seçilidir.
export default function Market() {
  const { t, lang } = useLanguage()
  const wide = useMediaQuery('(min-width: 64rem)')
  const { data, isLoading } = useMarketOverview()
  const [params, setParams] = useSearchParams()
  const [selectedSymbol, setSelectedSymbol] = useState(null)
  const tab = ['goldfx', 'world', 'watch', 'compare'].includes(params.get('tab')) ? params.get('tab') : 'stocks'
  const setTab = (next) => setParams(next === 'stocks' ? {} : { tab: next }, { replace: true })
  const indexCode = params.get('index') === 'xu100' ? 'XU100' : 'XU030'
  const setIndexCode = (next) => setParams(next === 'XU100' ? { index: 'xu100' } : {}, { replace: true })

  const bist100Query = useIndexStocks('XU100', tab === 'stocks' && indexCode === 'XU100')
  const stocks = (indexCode === 'XU100' ? bist100Query.data : data?.stocks) ?? []
  const bist100 = data?.indices?.find((i) => i.symbol === 'XU100.IS')
  const bist30 = data?.indices?.find((i) => i.symbol === 'XU030.IS')
  const usd = data?.strip?.find((q) => q.symbol === 'USD')
  const topGainer = stocks.reduce((b, s) => ((s.changePercent ?? -Infinity) > (b?.changePercent ?? -Infinity) ? s : b), null)
  const selected = stocks.find((s) => s.symbol === selectedSymbol) ?? topGainer
  // Hacim sırası (1 = en çok işlem gören) — panelde "BIST 30 içinde 3. hisse"
  const volumeRank = selected ? [...stocks].sort((a, b) => (b.volume ?? -1) - (a.volume ?? -1)).indexOf(selected) + 1 : null

  // Backend'in verdiği gerçek son işlem zamanı (tarayıcının veriyi aldığı an değil)
  const { asOf } = sessionOf(bist100)
  // Fiyat zamanı ve gecikme md+ ekranda üstteki durum şeridinde; şerit mobilde yok → başlıkta yalnız mobilde
  const meta = (
    <>
      <span className="hidden md:inline">{t('market.meta')}</span>
      <span className="md:hidden">{t('market.delayShort')}{asOf && ` · ${formatAsOf(asOf, undefined, lang)}`}</span>
    </>
  )

  return (
    <Page
      title={t('nav.market')}
      meta={meta}
      actions={
        <>
          <Ticker label="BIST 100" quote={bist100} />
          <Ticker label="USD/TRY" quote={usd} money />
          <AlertsButton symbol={wide && tab === 'stocks' ? selected?.symbol : null} />
        </>
      }
      tabs={
        <>
          <PageTab active={tab === 'stocks'} onClick={() => setTab('stocks')}>{t('market.tileStocks')}</PageTab>
          <PageTab active={tab === 'goldfx'} onClick={() => setTab('goldfx')}>{t('market.tileGoldFx')}</PageTab>
          <PageTab active={tab === 'world'} onClick={() => setTab('world')}>{t('world.tab')}</PageTab>
          <PageTab active={tab === 'watch'} onClick={() => setTab('watch')}>{t('watch.tab')}</PageTab>
          <PageTab active={tab === 'compare'} onClick={() => setTab('compare')}>{t('compare.tab')}</PageTab>
        </>
      }
    >
      {/* İzleme listesi, Karşılaştır ve Dünya piyasa özetini beklemez: kendi verileri var */}
      {tab === 'watch' ? (
        <WatchlistPanel />
      ) : tab === 'compare' ? (
        <ComparePanel />
      ) : tab === 'world' ? (
        <WorldPanel bist100={bist100} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : tab === 'stocks' ? (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-4">
          <div className="min-w-0">
            <StockPanel
              stocks={stocks}
              bist30={bist30}
              bist100={bist100}
              indexes={INDEXES}
              indexCode={indexCode}
              onIndexChange={setIndexCode}
              loading={indexCode === 'XU100' && bist100Query.isLoading}
              selected={selected?.symbol}
              onSelect={setSelectedSymbol}
            />
          </div>
          {/* Sağ panel: başlığın altında yapışık kalır, uzunsa kendi içinde kayar. Kaydıran öğe kartın kendisidir:
              çubuk kartın içinde kalır, kartın kenarı sayfanın kenarıyla hizalı durur */}
          {wide && selected && (
            <StockDetail
              stock={selected}
              volumeRank={volumeRank}
              indexLabel={INDEXES[indexCode]}
              className="scroll-quiet sticky top-40 max-h-[calc(100dvh-11rem)] overflow-y-auto overscroll-contain"
            />
          )}
        </div>
      ) : (
        <>
          <p className="mb-4 text-ui text-muted-foreground">{t('goldfx.sourceNote')}</p>
          <GoldFxPanel strip={data?.strip ?? []} />
        </>
      )}
    </Page>
  )
}
