import { useLanguage } from '@/contexts/LanguageContext'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { usePriceHistory } from '@/hooks/queries'
import { compact, compactAmount, formatMoney, formatMoneyRange, formatPct, formatShare, num, pctCls } from '@/lib/format'
import { rangeChange } from './rangeChange'

const DAY = 86400

// Değerin 52 haftalık banttaki yeri biliniyor mu?
const hasBand = (s) => s.week52Low != null && s.week52High != null && s.week52High > s.week52Low

// Zirveden dibe en büyük düşüş (%; pozitif sayı). Bugünkü fiyat da seriye katılır.
function maxDrawdown(candles, price) {
  let peak = 0
  let dd = 0
  for (const close of [...candles.map((k) => k.close), price]) {
    if (close > peak) peak = close
    else if (peak > 0) dd = Math.max(dd, ((peak - close) / peak) * 100)
  }
  return dd
}

// Günlük oynaklık: günlük getirilerin standart sapması (%). Kısa seride anlamsız, en az 20 gün.
function dailyVolatility(candles) {
  const rets = []
  for (let i = 1; i < candles.length; i++) {
    if (candles[i - 1].close) rets.push((candles[i].close - candles[i - 1].close) / candles[i - 1].close)
  }
  if (rets.length < 20) return null
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length
  const variance = rets.reduce((a, r) => a + (r - mean) ** 2, 0) / (rets.length - 1)
  return Math.sqrt(variance) * 100
}

// Serinin günlük ortalama işlem tutarı (adet × kapanış).
function avgTurnover(candles) {
  const vals = candles.filter((k) => k.volume != null).map((k) => k.volume * k.close)
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
}

// Hisse istatistikleri: dönem getirisi + kutucuklar. Her kutucuk etiket + değer + kısa alt satır gösterir;
// tam cümle ipucunda (dokunmatikte ipucu açılmaz, anlam görünür satırda kalır).
// s: { price, dayHigh, dayLow, week52High, week52Low, volume }; currency: fiyatın para birimi.
// Dönem getirisi grafik rozetiyle aynı tabanı kullanır (rangeChange): aynı ekranda "1 ay" tek değerdir.
// Piyasa'daki hisse kartı (StockDetail), varlık sayfası ve alım özeti aynı bloğu kullanır.
// volumeRank / rankIndex: hacim sırası ve hangi listede olduğu ("BIST 30") — yalnız Piyasa verir.
// lead: verilirse düzen yataydır; solda lead ve dönem getirisi, sağda kutucuklar. Dar kapsayıcıda alt alta iner.
export function StockStats({ market, symbol, s, volumeRank, rankIndex, currency = 'TRY', lead }) {
  const { t } = useLanguage()
  const { data: month } = usePriceHistory(market, symbol, 'Stock', '1mo')
  const { data: quarter } = usePriceHistory(market, symbol, 'Stock', '3mo')
  const { data: year } = usePriceHistory(market, symbol, 'Stock', '1y')
  const series = year?.candles ?? []
  // Yeni listelenen hissede dönem, geçmişten uzunsa getiri yazılmaz: aynı ilk fiyat "3 ay" ve "1 yıl" diye okunurdu
  const historyDays = series.length > 1 ? (series[series.length - 1].time - series[0].time) / DAY : 0
  const returns = [['1mo', month, 25], ['3mo', quarter, 80], ['1y', year, 330]].map(([range, history, needed]) => {
    if (historyDays < needed) return [range, null]
    const rc = rangeChange(range, s.price, null, history?.previousClose)
    return [range, rc?.changePct ?? null]
  })
  const yearBase = year?.previousClose
  const cost = 10000
  const fill = (key, vars) => Object.entries(vars).reduce((str, [k, v]) => str.replaceAll(`{${k}}`, v), t(key))
  // "1 yıl önce / son 1 yılda" diyen kutucuklar yalnız seri gerçekten ~1 yılı kapsıyorsa (yeni listelenen hisse değilse)
  const fullYear = historyDays > 330

  const tiles = []

  if (s.dayHigh != null && s.dayLow != null && s.dayHigh > s.dayLow) {
    const pos = ((s.price - s.dayLow) / (s.dayHigh - s.dayLow)) * 100
    const where = pos < 33 ? 'market.where.low' : pos > 67 ? 'market.where.high' : 'market.where.mid'
    tiles.push({
      key: 'day',
      label: t('market.stat.today'),
      value: formatMoneyRange(s.dayLow, s.dayHigh, currency),
      sub: t(where),
      hint: fill('market.dayRangeText', { range: formatMoneyRange(s.dayLow, s.dayHigh, currency), where: t(where) }),
    })
  }

  if (hasBand(s)) {
    const below = ((s.week52High - s.price) / s.week52High) * 100
    const above = ((s.price - s.week52Low) / s.week52Low) * 100
    const atPeak = below <= 0.5
    tiles.push({
      key: 'w52',
      label: t('market.stat.week52'),
      value: formatMoneyRange(s.week52Low, s.week52High, currency),
      sub: atPeak ? t('market.stat.atPeak') : fill('market.stat.belowPeak', { below: formatShare(below) }),
      hint: atPeak
        ? t('market.atPeak')
        : fill('market.band52Text', { low: formatMoney(s.week52Low, currency), high: formatMoney(s.week52High, currency), below: formatShare(below), above: formatShare(above) }),
    })
  }

  if (fullYear && yearBase && s.price != null) {
    const worth = formatMoney((cost * s.price) / yearBase, currency, 0)
    const invested = formatMoney(cost, currency, 0)
    tiles.push({
      key: 'worth',
      label: fill('market.stat.ifInvested', { amount: invested }),
      value: worth,
      sub: t('market.stat.ifInvestedSub'),
      hint: fill('market.stat.ifInvestedText', { amount: invested, value: worth }),
    })
  }

  if (fullYear && s.price != null) {
    const dd = maxDrawdown(series, s.price)
    tiles.push({
      key: 'dd',
      label: t('market.stat.drawdown'),
      value: dd > 0 ? `−${formatShare(dd)}` : formatShare(0),
      sub: t('market.stat.drawdownSub'),
      hint: fill('market.stat.drawdownText', { dd: formatShare(dd) }),
    })
  }

  const vol = fullYear ? dailyVolatility(series) : null
  if (vol != null) {
    tiles.push({
      key: 'vol',
      label: t('market.stat.volatility'),
      value: `±%${num(vol, 1)}`,
      sub: t('market.stat.volatilitySub'),
      hint: fill('market.stat.volatilityText', { v: `%${num(vol, 1)}` }),
    })
  }

  if (s.volume != null && s.price != null) {
    const turnover = s.volume * s.price
    const avg = avgTurnover(series)
    const big = (v) => compactAmount(v, currency)
    const rank = volumeRank > 0 ? ' ' + fill('market.stat.rankText', { index: rankIndex, rank: volumeRank }) : ''
    tiles.push({
      key: 'turnover',
      label: t('market.stat.turnover'),
      value: big(turnover),
      sub: avg ? fill('market.stat.turnoverSub', { x: num(turnover / avg, 1) }) : `${compact(s.volume)} ${t('market.volumeUnit')}`,
      hint:
        (avg
          ? fill('market.stat.turnoverText', { vol: compact(s.volume), value: big(turnover), avg: big(avg) })
          : fill('market.stat.turnoverTextNoAvg', { vol: compact(s.volume), value: big(turnover) })) + rank,
    })
  }

  const returnsBlock = returns.some(([, v]) => v != null) && (
    <div className="mt-4 border-t border-border pt-4">
      <div className="label mb-2 text-muted-foreground">{t('market.returns')}</div>
      <div className="grid grid-cols-3 divide-x divide-border">
        {returns.map(([range, v]) => (
          <div key={range} className="px-2 text-center">
            <div className="text-micro text-muted-foreground">{t(`change.period.${range}`)}</div>
            <div className={cn('tabular mt-0.5 text-ui font-bold', pctCls(v))}>{formatPct(v)}</div>
          </div>
        ))}
      </div>
    </div>
  )

  // Sütun sayısı kapsayıcı genişliğine göre (dar panel 2, geniş sayfa 3)
  const tileGrid = tiles.length > 0 && (
    <div className="grid grid-cols-2 gap-x-4 gap-y-4 @lg:grid-cols-3">
      {tiles.map((tile) => (
        <Tooltip key={tile.key} content={tile.hint}>
          <div
            tabIndex={0}
            className="min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <div className="label text-muted-foreground">{tile.label}</div>
            <div className="tabular mt-1 text-figure font-bold text-foreground">{tile.value}</div>
            <div className="tabular mt-0.5 text-micro text-muted-foreground">{tile.sub}</div>
          </div>
        </Tooltip>
      ))}
    </div>
  )

  // En az yükseklik: hisse değişince geçmiş yüklenirken
  // kart kısalıp alttaki liste zıplamasın.
  if (lead) {
    return (
      <div className="@container mt-4 border-t border-border pt-4">
        <div className="grid gap-y-4 @xl:min-h-40 @xl:grid-cols-[232px_minmax(0,1fr)]">
          <div className="@xl:pr-4">{lead}{returnsBlock}</div>
          <div className="@container border-t border-border pt-4 @xl:border-l @xl:border-t-0 @xl:pl-4 @xl:pt-0">{tileGrid}</div>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Kart içinde kart yok (BL-14): bloklar ince ayırıcıyla ayrılır */}
      {returnsBlock}
      {tileGrid && <div className="@container mt-4 border-t border-border pt-4">{tileGrid}</div>}
    </>
  )
}
