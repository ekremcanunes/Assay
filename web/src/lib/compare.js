// Serileri ortak bir güne göre 100'e eşitler. items: [{ candles: [{ time, close }] }]
// Ortak gün: en geç başlayan serinin ilk günü. Böylece hepsi aynı dönemi anlatır.
// Gün Türkiye saatiyle (UTC+3): haftalık mum İstanbul'da pazartesi 00:00'dır, UTC'de pazar görünürdü.
const dayOf = (unix) => new Date((unix + 3 * 3600) * 1000).toISOString().slice(0, 10)

export function rebase(items) {
  const byDay = items.map(({ candles }) => {
    const days = new Map()
    for (const c of candles) days.set(dayOf(c.time), c.close)
    return [...days].sort(([a], [b]) => (a < b ? -1 : 1))
  })
  const starts = byDay.filter((d) => d.length).map((d) => d[0][0])
  if (!starts.length) return items.map(() => [])
  const start = starts.reduce((a, b) => (a > b ? a : b))
  return byDay.map((days) => {
    const base = days.filter(([d]) => d <= start).at(-1)?.[1]
    if (!base) return []
    return [{ time: start, value: 100 }, ...days.filter(([d]) => d > start).map(([time, close]) => ({ time, value: (close / base) * 100 }))]
  })
}
