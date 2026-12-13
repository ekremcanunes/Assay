import { useLanguage } from '@/contexts/LanguageContext'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { num, pct, pctCls, compact, bandPos } from './marketFormat'

const DAY = 86400

// Son kapanışa göre dönem getirisi: günler önceki (veya en yakın önceki) kapanışla karşılaştırılır.
// 1 yıl = serinin ilk kapanışı (seri zaten 1 yıllık).
function returnsOf(candles, price) {
  if (!candles.length || price == null) return null
  const now = Date.now() / 1000
  const closeBefore = (days) => {
    const cut = now - days * DAY
    let c = null
    for (const k of candles) {
      if (k.time > cut) break
      c = k.close
    }
    return c
  }
  const r = (base) => (base ? ((price - base) / base) * 100 : null)
  return [
    ['market.ret1m', r(closeBefore(30))],
    ['market.ret3m', r(closeBefore(91))],
    ['market.ret1y', r(candles[0].close)],
  ]
}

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
// s: { price, dayHigh, dayLow, week52High, week52Low, volume }; candles: 1 yıllık günlük seri; cur: para birimi işareti.
// Piyasa paneli (StockDetail), varlık sayfası ve alım özeti aynı bloğu kullanır.
// volumeRank / rankIndex: hacim sırası ve hangi listede olduğu ("BIST 30") — yalnız Piyasa paneli verir.
export function StockStats({ s, candles, volumeRank, rankIndex, cur = '₺' }) {
  const { t } = useLanguage()
  const series = candles ?? []
  const returns = returnsOf(series, s.price)
  const fill = (key, vars) => Object.entries(vars).reduce((str, [k, v]) => str.replaceAll(`{${k}}`, v), t(key))
  // "1 yıl önce / son 1 yılda" diyen kutucuklar yalnız seri gerçekten ~1 yılı kapsıyorsa (yeni listelenen hisse değilse)
  const fullYear = series.length > 1 && series[series.length - 1].time - series[0].time > 330 * DAY

  const tiles = []

  if (s.dayHigh != null && s.dayLow != null && s.dayHigh > s.dayLow) {
    const pos = ((s.price - s.dayLow) / (s.dayHigh - s.dayLow)) * 100
    const where = pos < 33 ? 'market.where.low' : pos > 67 ? 'market.where.high' : 'market.where.mid'
    tiles.push({
      key: 'day',
      label: t('market.stat.today'),
      value: `${num(s.dayLow)} – ${num(s.dayHigh)} ${cur}`,
      sub: t(where),
      hint: fill('market.dayRangeText', { low: num(s.dayLow), high: num(s.dayHigh), cur, where: t(where) }),
    })
  }

  if (bandPos(s) != null) {
    const below = ((s.week52High - s.price) / s.week52High) * 100
    const above = ((s.price - s.week52Low) / s.week52Low) * 100
    const atPeak = below <= 0.5
    tiles.push({
      key: 'w52',
      label: t('market.stat.week52'),
      value: `${num(s.week52Low)} – ${num(s.week52High)} ${cur}`,
      sub: atPeak ? t('market.stat.atPeak') : fill('market.stat.belowPeak', { below: Math.round(below) }),
      hint: atPeak
        ? t('market.atPeak')
        : fill('market.band52Text', { low: num(s.week52Low), high: num(s.week52High), cur, below: Math.round(below), above: Math.round(above) }),
    })
  }

  if (fullYear && series[0].close && s.price != null) {
    const worth = num((10000 * s.price) / series[0].close, 0)
    tiles.push({
      key: 'worth',
      label: fill('market.stat.ifInvested', { cur }),
      value: `${worth} ${cur}`,
      sub: t('market.stat.ifInvestedSub'),
      hint: fill('market.stat.ifInvestedText', { cur, value: worth }),
    })
  }

  if (fullYear && s.price != null) {
    const dd = Math.round(maxDrawdown(series, s.price))
    tiles.push({
      key: 'dd',
      label: t('market.stat.drawdown'),
      value: `-${dd}%`,
      sub: t('market.stat.drawdownSub'),
      hint: fill('market.stat.drawdownText', { dd }),
    })
  }

  const vol = fullYear ? dailyVolatility(series) : null
  if (vol != null) {
    tiles.push({
      key: 'vol',
      label: t('market.stat.volatility'),
      value: `±${num(vol, 1)}%`,
      sub: t('market.stat.volatilitySub'),
      hint: fill('market.stat.volatilityText', { v: num(vol, 1) }),
    })
  }

  if (s.volume != null && s.price != null) {
    const turnover = s.volume * s.price
    const avg = avgTurnover(series)
    const rank = volumeRank > 0 ? ' ' + fill('market.stat.rankText', { index: rankIndex, rank: volumeRank }) : ''
    tiles.push({
      key: 'turnover',
      label: t('market.stat.turnover'),
      value: `${compact(turnover)} ${cur}`,
      sub: avg ? fill('market.stat.turnoverSub', { x: num(turnover / avg, 1) }) : `${compact(s.volume)} ${t('market.volumeUnit')}`,
      hint:
        (avg
          ? fill('market.stat.turnoverText', { vol: compact(s.volume), value: compact(turnover), avg: compact(avg), cur })
          : fill('market.stat.turnoverTextNoAvg', { vol: compact(s.volume), value: compact(turnover), cur })) + rank,
    })
  }

  return (
    <>
      {/* Kart içinde kart yok (BL-14): bloklar ince ayırıcıyla ayrılır */}
      {returns && (
        <div className="mt-4 border-t border-border pt-4">
          <div className="label mb-2 text-muted-foreground">{t('market.returns')}</div>
          <div className="grid grid-cols-3 divide-x divide-border">
            {returns.map(([label, v]) => (
              <div key={label} className="px-2 text-center">
                <div className="text-micro text-muted-foreground">{t(label)}</div>
                <div className={cn('tabular mt-0.5 text-ui font-bold', pctCls(v))}>{pct(v)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tiles.length > 0 && (
        // Sütun sayısı kapsayıcı genişliğine göre (dar Piyasa paneli 2, geniş sayfa 3)
        <div className="@container mt-4 border-t border-border pt-4">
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
        </div>
      )}
    </>
  )
}
