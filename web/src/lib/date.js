// Tarihler uygulama genelinde "YYYY-MM-DD" string'i olarak taşınır.
// Date nesnesine çevirirken yerel takvim günü korunur — böylece UTC kayması
// yüzünden "bir gün geri gitme" hatası oluşmaz.

export function toDateString(date) {
  if (!date) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function fromDateString(value) {
  if (!value) return undefined
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return undefined
  return new Date(y, m - 1, d)
}

export function todayString() {
  return toDateString(new Date())
}

/** Backend'e gönderilecek ISO tarih — gün UTC gece yarısı olarak sabitlenir. */
export function toApiDate(value) {
  return value ? `${value}T00:00:00.000Z` : null
}

/** Gün sonu — "bu tarihe kadar" filtrelerinin son günü dışlamaması için. */
export function toApiEndOfDay(value) {
  return value ? `${value}T23:59:59.999Z` : null
}

// Ekrandaki tarih biçimleri (DESIGN.md §12). Başka biçim yazılmaz.
const STYLES = {
  short: { day: 'numeric', month: 'short' },                                      // 25 Ara
  medium: { day: 'numeric', month: 'short', year: 'numeric' },                    // 25 Ara 2026
  long: { day: 'numeric', month: 'long', year: 'numeric' },                       // 25 Aralık 2026
  month: { month: 'long', year: 'numeric' },                                      // Aralık 2026
  monthShort: { month: 'short' },                                                  // Ara
  weekday: { day: 'numeric', month: 'long', weekday: 'long' },                    // 25 Aralık Cuma
  time: { hour: '2-digit', minute: '2-digit' },                                   // 14:05
  dateTime: { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, // 25 Ara 14:05
}

// value: Date, ISO zaman ya da "YYYY-MM-DD". Gün string'i yerel güne çevrilir, saat dilimi günü kaydırmaz.
export function formatDate(value, lang = 'tr', style = 'medium', timeZone) {
  if (!value) return ''
  const date = typeof value === 'string' && value.length === 10 ? fromDateString(value) : new Date(value)
  if (!date) return ''
  return date.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { ...STYLES[style], timeZone })
}
