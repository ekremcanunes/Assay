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

// Miktarın birimi: dövizde kendi işareti, altında gram, hissede adet. Endeks alınıp satılmaz, "birim" denir.
const FX_SIGN = { USD: '$', EUR: '€', GBP: '£' }
export function unitOf(i, t) {
  if (i.assetType === 'Gold') return t('buy.unitGram')
  if (i.assetType === 'Currency') return FX_SIGN[i.symbol]
  return t(i.symbol === 'XU100' ? 'pick.unitIndex' : 'buy.unitPiece')
}

// Miktar + birim: dövizde işaret önde ($1.234,00), altın ve hissede birim sonda (12,40 gram)
export const quantityText = (i, text, t) => (i.assetType === 'Currency' ? `${unitOf(i, t)}${text}` : `${text} ${unitOf(i, t)}`)

// Fiyat serisinin para birimi: ABD hissesi dolar, gerisi (BIST, altın, döviz) lira
export const currencyOf = (i) => (i.market === 'US' ? 'USD' : 'TRY')

// Aramada hazır varlıklar da bulunsun: "altın", "dolar", "bist". Kelime başından eşleşir, Türkçe harf fark etmez.
const ALIASES = {
  XU100: 'bist 100 xu100 endeks borsa index',
  XAU: 'gram altin gold xau',
  USD: 'usd/try dolar dollar',
  EUR: 'eur/try euro avro',
  GBP: 'gbp/try sterlin pound',
}
const fold = (s) => s.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const matchQuick = (list, query) => list.filter((i) => ` ${ALIASES[i.symbol]}`.includes(` ${fold(query)}`))
