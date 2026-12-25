// Sayı alanlarının yazımı: ekranda Türkçe biçim (10.000,50), koda giden ham değer noktalı (10000.50).

export function formatRaw(raw) {
  const [int, dec] = String(raw ?? '').split('.')
  const grouped = int.replace(/\B(?=(\d{3})+$)/g, '.')
  return dec === undefined ? grouped : `${grouped},${dec}`
}

// Yapıştırılan metin yabancı biçimde olabilir: 1,234.56 ve 1234.56 da doğru okunur; 1.234 binliktir.
function fromPasted(text) {
  const t = text.replace(/[\s₺$€£]/g, '')
  if (t.includes(',') && t.lastIndexOf('.') > t.lastIndexOf(',')) return t.replaceAll(',', '')
  if (/^\d+\.\d+$/.test(t) && !/^\d{1,3}\.\d{3}$/.test(t)) return t
  return fromTyped(t)
}

const fromTyped = (text) => text.replaceAll('.', '').replaceAll(',', '.')

export const parseInput = (text, pasted) => (pasted ? fromPasted(text) : fromTyped(text))

// İmleç, solundaki rakam (ve virgül) sayısına göre yerine konur; araya giren binlik noktaları sayılmaz
export function caretAfter(text, count) {
  let i = 0
  for (let seen = 0; i < text.length && seen < count; i++) if (text[i] !== '.') seen++
  return i
}
