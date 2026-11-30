import { num } from './marketFormat'

// Grafikte seçili aralığa göre fiyat değişimi.
// Taban: 1G'de dünkü kapanış (quote); diğer aralıklarda dönemin ilk mumundan önceki kapanış
// (Yahoo chartPreviousClose, history.previousClose). Dönem tabanı yoksa (seri yükleniyor,
// eski önbellek) günlük değişime düşülür ve dönen range '1d' olur: etiket değerle tutarlı kalır.
export function rangeChange(range, price, previousClose, periodBase) {
  const useRange = range !== '1d' && periodBase ? range : '1d'
  const base = useRange === '1d' ? previousClose : periodBase
  if (price == null || !base) return null
  const change = price - base
  return { range: useRange, base, change, changePct: (change / base) * 100 }
}

// Görünür etiket ("Bugün", "1 ay") ve ipucu metni.
export const rangeLabel = (t, rc) => t(`change.period.${rc.range}`)

export const rangeHint = (t, rc, cur) =>
  (rc.range === '1d' ? t('change.hint.day') : t('change.hint.period'))
    .replace('{base}', `${num(rc.base)} ${cur}`)
    .replace('{period}', rangeLabel(t, rc))
