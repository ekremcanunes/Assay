// Enstrüman kimliği (market, symbol, assetType) — Karşılaştır, simülatör ve alarm seçicisinin ortak dili.
// Adres çubuğunda "BIST:THYAO", altın ve dövizde ":XAU" yazılır.
const INDEX = { assetType: 'Stock', market: 'BIST', symbol: 'XU100' }
const GOLD = { assetType: 'Gold', market: '', symbol: 'XAU' }
const FX = ['USD', 'EUR', 'GBP'].map((symbol) => ({ assetType: 'Currency', market: '', symbol }))

// Aramasız seçilenler. Endeks alım-satım ve alarm nesnesi değildir; onu yalnız isteyen ekran gösterir.
export const QUICK = [GOLD, ...FX]
export const QUICK_WITH_INDEX = [INDEX, ...QUICK]

export const keyOf = (i) => `${i.market}:${i.symbol}`

export function parseKey(key) {
  const [market, symbol] = (key ?? '').toUpperCase().split(':')
  if (!symbol) return null
  if (market === 'BIST' || market === 'US') return { assetType: 'Stock', market, symbol }
  return QUICK.find((q) => market === '' && q.symbol === symbol) ?? null
}

export function labelOf(i, t) {
  if (i.assetType === 'Gold') return t('pick.gold')
  if (i.assetType === 'Currency') return `${i.symbol}/TRY`
  return i.symbol === 'XU100' ? 'BIST 100' : i.symbol
}

export const currencySign = (c) => (c === 'USD' ? '$' : '₺')
