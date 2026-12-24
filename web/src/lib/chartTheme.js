// Token'ı CSS renk dizesine çevirir: "152 72% 28%" → "hsl(152 72% 28%)".
// alpha verilirse "hsl(152 72% 28% / 0.22)". Tek renk kaynağı index.css;
// grafikte ad-hoc renk yok (DESIGN.md RN-02).
export const token = (name, alpha) => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (!raw) return 'transparent'
  return alpha == null ? `hsl(${raw})` : `hsl(${raw} / ${alpha})`
}
