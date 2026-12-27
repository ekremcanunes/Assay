import { useEffect, useMemo, useRef, useState } from 'react'
import { createChart, CandlestickSeries, AreaSeries, HistogramSeries } from 'lightweight-charts'
import { useLanguage } from '@/contexts/LanguageContext'
import { useTheme } from '@/contexts/ThemeContext'
import { usePriceHistory } from '@/hooks/queries'
import { Skeleton } from '@/components/ui/skeleton'
import { Segment } from '@/components/Segment'
import { token } from '@/lib/chartTheme'
import { num } from '@/lib/format'
import { ChartArea, ChartCandlestick, ExternalLink } from 'lucide-react'

const RANGES = ['1d', '1w', '1mo', '3mo', '1y', '5y']
const RANGE_LABEL = { '1d': '1G', '1w': '1H', '1mo': '1A', '3mo': '3A', '1y': '1Y', '5y': '5Y' }

// Alan grafiği varlığın kategori rengiyle çizilir (RN-08: türü ayırır, artı/eksi anlamı vermez)
const AREA_TOKEN = { Stock: '--cat-stock', Gold: '--cat-gold', Currency: '--cat-fx' }

// Grafik türü tercihi (alan | mum) sayfalar arası kalıcı
const TYPE_KEY = 'chartType'

// Yalnızca TradingView'de gerçekten bulunan semboller için dış bağlantı üretilir.
const tradingViewUrl = (symbol, assetType, exchange) => {
  if (assetType === 'Gold') return 'https://www.tradingview.com/chart/?symbol=TVC%3AGOLD'
  if (assetType === 'Currency') return `https://www.tradingview.com/chart/?symbol=FX_IDC%3A${symbol}TRY`
  if (exchange === 'BIST') return `https://www.tradingview.com/chart/?symbol=BIST%3A${symbol}`
  return null
}

// range + onRangeChange verilirse aralık dışarıdan yönetilir (başlıktaki dönem değişimi aynı aralığı izler);
// verilmezse bileşen kendi durumunu tutar.
export default function PriceChart({ market = '', symbol, assetType = 'Stock', exchange, height = 320, range: rangeProp, onRangeChange }) {
  const { t, lang } = useLanguage()
  const { dark } = useTheme() // tema değişince grafik yeni token'larla yeniden kurulur
  const [ownRange, setOwnRange] = useState('1mo')
  const range = rangeProp ?? ownRange
  const setRange = onRangeChange ?? setOwnRange
  const containerRef = useRef(null)
  const { data, isLoading, isError } = usePriceHistory(market, symbol, assetType, range)
  const [chartType, setChartType] = useState(() => (localStorage.getItem(TYPE_KEY) === 'candle' ? 'candle' : 'area'))
  const chooseType = (next) => {
    setChartType(next)
    localStorage.setItem(TYPE_KEY, next)
  }

  const candles = useMemo(() => data?.candles ?? [], [data])
  const tvUrl = tradingViewUrl(symbol, assetType, exchange)
  // Döviz serisinde OHLC dört alan da aynı (Frankfurter günlük kapanış verir) → mum anlamsız, hep alan
  const canCandle = assetType !== 'Currency'
  const showCandle = canCandle && chartType === 'candle'

  useEffect(() => {
    if (!containerRef.current || candles.length === 0) return

    const chart = createChart(containerRef.current, {
      height,
      autoSize: true, // kutu daralınca (ör. yandaki kart sonradan gelince) grafik de daralır
      layout: {
        background: { color: 'transparent' },
        textColor: token('--muted-foreground'),
        fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim(),
        fontSize: 11,
        // Apache-2.0 NOTICE: ya bu logo kalacak ya da uygulamada kalıcı bir
        // tradingview.com bağlantısı bulunacak. Kalıcı bağlantı Landing alt bilgisinde
        // olduğu için logo kapalı. O satır kalkarsa logoyu geri aç.
        attributionLogo: false,
      },
      localization: { locale: lang === 'tr' ? 'tr-TR' : 'en-US', priceFormatter: (v) => num(v) },
      grid: {
        vertLines: { color: token('--border') },
        horzLines: { color: token('--border') },
      },
      rightPriceScale: { borderColor: token('--border') },
      timeScale: {
        borderColor: token('--border'),
        timeVisible: range === '1d' || range === '1w',
        secondsVisible: false,
      },
      crosshair: {
        vertLine: { color: token('--muted-foreground'), labelBackgroundColor: token('--foreground') },
        horzLine: { color: token('--muted-foreground'), labelBackgroundColor: token('--foreground') },
      },
      handleScale: { axisPressedMouseMove: false },
    })

    const up = token('--up')
    const down = token('--down')

    if (!showCandle) {
      const cat = symbol === 'XU100' ? '--cat-index' : AREA_TOKEN[assetType] ?? '--cat-other'
      const area = chart.addSeries(AreaSeries, {
        lineColor: token(cat),
        topColor: token(cat, 0.22),
        bottomColor: 'transparent',
        lineWidth: 2,
        priceLineVisible: false,
      })
      area.setData(candles.map((c) => ({ time: c.time, value: c.close })))
    } else {
      // Gövde %85 (göz yormasın); kenar ve fitil tam renk. Mumda yön bilgisi önemli: up/down (RN-05)
      const series = chart.addSeries(CandlestickSeries, {
        upColor: token('--up', 0.85),
        downColor: token('--down', 0.85),
        borderUpColor: up,
        borderDownColor: down,
        wickUpColor: up,
        wickDownColor: down,
        priceLineVisible: false,
      })
      series.setData(
        candles.map((c) => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close }))
      )
    }

    // Hacim — alt %20'ye sıkıştırılmış ayrı ölçek. Nötr renk: arka planda kalır, fiyatla yarışmaz
    const withVolume = candles.filter((c) => c.volume != null)
    if (withVolume.length > 0) {
      const volume = chart.addSeries(HistogramSeries, { priceScaleId: '', priceLineVisible: false, lastValueVisible: false, color: token('--muted-foreground', 0.25) })
      volume.setData(withVolume.map((c) => ({ time: c.time, value: c.volume })))
      volume.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })
    }

    chart.timeScale().fitContent()

    return () => chart.remove()
  }, [candles, symbol, assetType, range, height, dark, lang, showCandle])

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Segment
          label={t('compare.range')}
          options={RANGES.map((r) => [r, RANGE_LABEL[r]])}
          value={range}
          onChange={setRange}
          className="tabular [&>button]:px-2.5"
        />
        {canCandle && (
          <Segment
            label={t('chart.type')}
            options={[['area', t('chart.area'), ChartArea], ['candle', t('chart.candle'), ChartCandlestick]]}
            value={chartType}
            onChange={chooseType}
            iconOnly
            className="[&>button]:px-2.5"
          />
        )}
        {tvUrl && (
          <a
            href={tvUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex min-h-11 items-center gap-1 text-micro text-muted-foreground hover:text-foreground md:min-h-0"
          >
            {t('chart.openInTradingView')}
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {isLoading ? (
        <Skeleton style={{ height }} className="w-full" />
      ) : isError || candles.length === 0 ? (
        <div className="flex items-center justify-center text-micro text-muted-foreground" style={{ height }}>
          {t('chart.noData')}
        </div>
      ) : (
        <div ref={containerRef} className="w-full" style={{ height }} />
      )}
    </div>
  )
}
