// Değişim yüzdesi → zemin rengi. Yön up/down, şiddet opaklık; sıfır çevresi nötr.
// max: rengin doyduğu değişim. Opaklık 0.5'i geçmez: üstündeki foreground metin okunur kalır.
export const HEAT_MAX = 5

export function heatFill(change, max = HEAT_MAX) {
  if (change == null || Math.abs(change) < 0.05) return 'hsl(var(--secondary))'
  const alpha = 0.1 + 0.4 * Math.min(1, Math.abs(change) / max)
  return `hsl(var(${change > 0 ? '--up' : '--down'}) / ${alpha.toFixed(2)})`
}
