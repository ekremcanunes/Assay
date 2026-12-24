// Bir seriyi başka bir birimle ifade eder (BIST 100 / dolar) ve ilk günü 100 yapar.
// lagDays: haftalık mumun zamanı hafta başıdır, kapanışı hafta sonuna aittir; günlük kur o kadar ileriden okunur.
const DAY = 86400
// Gün Türkiye saatiyle (UTC+3): haftalık mum İstanbul'da pazartesi 00:00'dır, UTC'de pazar görünürdü.
const dayOf = (unix) => new Date((unix + 3 * 3600) * 1000).toISOString().slice(0, 10)

export function inUnitOf(candles, unit, lagDays = 0) {
  const points = []
  let i = 0
  let price = null
  for (const c of candles) {
    if (unit) {
      while (i < unit.length && unit[i].time <= c.time + (lagDays * DAY)) price = unit[i++].close
      if (!price) continue
    }
    points.push([dayOf(c.time), unit ? c.close / price : c.close])
  }
  const base = points[0]?.[1]
  return base ? [...new Map(points)].map(([time, v]) => ({ time, value: (v / base) * 100 })) : []
}
