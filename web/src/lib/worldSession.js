// Seansın Türkiye saatiyle gün içindeki yeri (dakika, 0–1440). Türkiye yıl boyu UTC+3'tür.
export const minuteOfDay = (date) => (Math.floor(new Date(date).getTime() / 60_000) + 180) % 1440

// Gece yarısını aşan seans iki parçaya bölünür. [[başlangıç, bitiş], …]
export function daySpans(start, end) {
  const a = minuteOfDay(start)
  const b = minuteOfDay(end) || 1440
  return b > a ? [[a, b]] : [[0, b], [a, 1440]]
}
