// Ekrandaki tüm sayılar bu dosyadan geçer (DESIGN.md §12). Biçim her dilde Türkçedir: binlik nokta,
// ondalık virgül; para ve yüzde simgesi önde; eksi işareti "−". Değer yoksa "—".
const missing = (v) => v == null || Number.isNaN(v)
const minus = (text) => text.replace('-', '−')

// signDisplay: yuvarlanınca sıfır olan küçük eksi sayı "−0,00" yazılmaz
const intl = (v, options) => minus(new Intl.NumberFormat('tr-TR', { signDisplay: 'negative', ...options }).format(v))

// Sade sayı: 14.250,30
export const num = (v, digits = 2) =>
  missing(v) ? '—' : intl(v, { minimumFractionDigits: digits, maximumFractionDigits: digits })

// Adet, gram, döviz miktarı: gereksiz sıfır yazılmaz. 1,0451
export const formatQuantity = (v, maxDigits = 4) => (missing(v) ? '—' : intl(v, { maximumFractionDigits: maxDigits }))

// Tutar, verilen para biriminde: ₺138,80 · $121,60
export const formatMoney = (v, currency = 'TRY', digits = 2) =>
  missing(v) ? '—' : intl(v, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits })

// Kâr/zarar ve fark: işaret hep yazılır. +₺12,00
export const formatSignedMoney = (v, currency = 'TRY', digits = 2) =>
  {
  const text = formatMoney(v, currency, digits)
  return v > 0 && /[1-9]/.test(text) ? `+${text}` : text
}

// Aralık: simge bir kez yazılır. ₺137,20 – 141,90
export const formatMoneyRange = (low, high, currency = 'TRY') =>
  missing(low) || missing(high) ? '—' : `${formatMoney(low, currency)} – ${num(high)}`

// Dar yer (eksen, hap): 100.000 altı tam, üstü kısa. ₺1,2 Mn
export const compactMoney = (v, currency = 'TRY') => {
  if (missing(v)) return '—'
  return Math.abs(v) >= 100_000
    ? compactAmount(v, currency)
    : formatMoney(v, currency, 0)
}

// İşlem hacmi gibi büyük tutar, her zaman kısa: ₺10,1 Mr
export const compactAmount = (v, currency = 'TRY') =>
  missing(v) ? '—' : intl(v, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 })

// Hacim gibi büyük adetler: 74,1 Mn
export const compact = (v) => (missing(v) ? '—' : intl(v, { notation: 'compact', maximumFractionDigits: 1 }))

// Değişim: +%27,99 · −%0,82
export const formatPct = (v, digits = 2) => {
  if (missing(v)) return '—'
  const text = num(Math.abs(v), digits)
  const zero = !/[1-9]/.test(text)
  return `${zero ? '' : v > 0 ? '+' : '−'}%${text}`
}

// Pay, oran: %62
export const formatShare = (v) => (missing(v) ? '—' : `%${num(v, 0)}`)

// Kâr/zarar metninin rengi
export const pctCls = (v) => (missing(v) ? 'text-muted-foreground' : v >= 0 ? 'text-up' : 'text-down')
