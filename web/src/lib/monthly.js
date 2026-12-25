// Ay sonu kapanışlarından ([{ month: '2026-12', close }], eskiden yeniye) saf hesap.
// Son kayıt içinde bulunulan aydır: ay bitmediği için "şimdiye kadar" anlamına gelir.

// Yıl × ay getirileri (%). İlk ayın öncesi bilinmediği için getirisi yoktur.
// total: yılın toplamı — önceki yılın son kapanışına göre; o yoksa null.
// average: ayın tüm yıllardaki ortalaması; bitmemiş ay katılmaz.
// ups: ayın kaç yılda arttığı ({ up, of }). Ortalamayı tek bir uç yıl şişirebilir; bu sayı onu gösterir.
export function monthlyReturns(months) {
  const byYear = new Map()
  const byMonth = Array.from({ length: 12 }, () => [])
  let yearBase = null
  for (let i = 1; i < months.length; i++) {
    const [y, m] = months[i].month.split('-').map(Number)
    const prev = months[i - 1]
    if (!prev.close) continue
    if (!byYear.has(y)) {
      yearBase = prev.month === `${y - 1}-12` ? prev.close : null
      byYear.set(y, { year: y, cells: Array(12).fill(null), total: null })
    }
    const pct = (months[i].close / prev.close - 1) * 100
    const row = byYear.get(y)
    row.cells[m - 1] = pct
    row.total = yearBase ? (months[i].close / yearBase - 1) * 100 : null
    if (i < months.length - 1) byMonth[m - 1].push(pct)
  }
  return {
    years: [...byYear.values()].reverse(),
    average: byMonth.map((v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)),
    ups: byMonth.map((v) => ({ up: v.filter((p) => p > 0).length, of: v.length })),
  }
}

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

// Ayın son günü. Serinin son ayı bitmediyse bugün kullanılır.
function monthEnd(month) {
  const [y, m] = month.split('-').map(Number)
  return Math.min(new Date(y, m, 0).getTime(), Date.now())
}

// Para ağırlıklı yıllık getiri (XIRR, %): alımlar bu faizle büyüseydi toplamı `value` ederdi.
// Bir yıldan az alımda null: kısa dönemi yıla çevirmek yanıltır.
function yearlyReturn(purchases, amount, value, end) {
  if (purchases.length < 12) return null
  const ages = purchases.map((p) => (end - monthEnd(p.month)) / YEAR_MS)
  const worth = (rate) => ages.reduce((sum, age) => sum + amount * (1 + rate) ** age, 0)
  let low = -0.9999
  let high = 1
  while (worth(high) < value) high *= 2
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2
    if (worth(mid) < value) low = mid
    else high = mid
  }
  return high * 100
}

// Her ay sonunda `amount` tutarında alım; bugünkü değer son fiyatla hesaplanır.
// count: alım sayısı (ay). Geçmiş istenen süreden kısaysa eldeki aylar kullanılır (purchases.length bunu söyler).
// purchases: her alımın fiyatı, alınan miktarı ve o ana kadarki toplam miktar.
// lump: aynı toplam para ilk alım gününde tek seferde konsaydı.
export function simulate(months, amount, count) {
  const done = months.slice(0, -1).filter((m) => m.close > 0).slice(-count)
  const now = months[months.length - 1]
  if (!done.length || !(now?.close > 0) || !(amount > 0)) return null
  let units = 0
  const purchases = done.map((m) => {
    const bought = amount / m.close
    units += bought
    return { month: m.month, price: m.close, bought, units }
  })
  const points = purchases.map((p, i) => ({ month: p.month, invested: amount * (i + 1), value: p.units * p.price }))
  const invested = amount * done.length
  const value = units * now.close
  points.push({ month: now.month, invested, value })
  return {
    points, purchases, invested, value, units,
    profit: value - invested,
    profitPct: (value / invested - 1) * 100,
    yearlyPct: yearlyReturn(purchases, amount, value, monthEnd(now.month)),
    avgPrice: invested / units,
    price: now.close,
    lump: { value: (invested / done[0].close) * now.close, pct: (now.close / done[0].close - 1) * 100 },
  }
}
