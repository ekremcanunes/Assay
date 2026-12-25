import { useEffect, useRef } from 'react'
import { createChart, AreaSeries, LineSeries, LineStyle } from 'lightweight-charts'
import { useLanguage } from '@/contexts/LanguageContext'
import { useTheme } from '@/contexts/ThemeContext'
import { token } from '@/lib/chartTheme'

// Birden çok serili çizgi grafiği. series: [{ key, color: '--token', points: [{ time: 'YYYY-MM-DD', value }], area, dashed }]
// onHover(değerler | null): imlecin altındaki değerler { key: value }; lejant bunu gösterir.
// max: verilirse dikey eksen 0–max olur; yan yana iki grafik aynı ölçekle okunsun diye.
// series ve onHover sabit referans olmalı (useMemo / useState), yoksa grafik her render'da yeniden kurulur.
export default function LineChart({ series, format, onHover, height = 320, label, max }) {
  const { dark } = useTheme()
  const { lang } = useLanguage()
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current) return
    const chart = createChart(ref.current, {
      height,
      autoSize: true,
      layout: {
        background: { color: 'transparent' },
        textColor: token('--muted-foreground'),
        fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim(),
        fontSize: 11,
        attributionLogo: false, // gerekçe: PriceChart
      },
      localization: { locale: lang === 'tr' ? 'tr-TR' : 'en-US', priceFormatter: (v) => format(v) },
      grid: { vertLines: { visible: false }, horzLines: { color: token('--border') } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderColor: token('--border') },
      crosshair: {
        vertLine: { color: token('--muted-foreground'), labelBackgroundColor: token('--foreground') },
        horzLine: { visible: false, labelVisible: false },
      },
      handleScale: false,
      handleScroll: false,
    })
    const drawn = series.map((s) => {
      const common = { lineWidth: 2, priceLineVisible: false, lastValueVisible: true }
      if (max) common.autoscaleInfoProvider = () => ({ priceRange: { minValue: 0, maxValue: max } })
      const line = s.area
        ? chart.addSeries(AreaSeries, { ...common, lineColor: token(s.color), topColor: token(s.color, 0.22), bottomColor: 'transparent' })
        : chart.addSeries(LineSeries, { ...common, color: token(s.color), lineStyle: s.dashed ? LineStyle.Dashed : LineStyle.Solid })
      line.setData(s.points)
      return [s.key, line]
    })
    chart.timeScale().fitContent()
    chart.subscribeCrosshairMove((p) =>
      onHover?.(p.time ? { time: p.time, values: Object.fromEntries(drawn.map(([key, line]) => [key, p.seriesData.get(line)?.value])) } : null))
    return () => chart.remove()
  }, [series, format, onHover, height, dark, lang, max])

  return <div ref={ref} role="img" aria-label={label} className="w-full" style={{ height }} />
}
