// Yuvarlak eksen: değerleri kapsayan, 4–7 bölmeli ölçek. at(v) → 0..1
export function niceScale(values) {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { ticks: [], at: () => 0 }
  const rough = (hi - lo || 1) / 5
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= rough)
  const from = Math.floor(lo / step) * step
  const to = Math.max(Math.ceil(hi / step) * step, from + step)
  const ticks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step)
  return { ticks, at: (v) => (v - from) / (to - from) }
}

// Birbirine ve başka noktaya değmeyen etiketleri seçer. box: etiketin grafiğe oranla boyu (%); etiket noktanın
// altındadır. Uçtaki noktalar önceliklidir.
export function placeLabels(points, box) {
  const far = (p) => Math.hypot(p.left - 50, p.top - 50)
  const kept = []
  for (const p of [...points].sort((a, b) => far(b) - far(a))) {
    const covered = points.some((o) => o !== p && Math.abs(o.left - p.left) < box.w / 2 + 1 && o.top > p.top - 1 && o.top < p.top + box.h + 2)
    if (!covered && kept.every((k) => Math.abs(k.left - p.left) >= box.w || Math.abs(k.top - p.top) >= box.h)) kept.push(p)
  }
  return points.map((p) => ({ ...p, labeled: kept.includes(p) }))
}
