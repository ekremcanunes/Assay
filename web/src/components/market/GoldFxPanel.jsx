import { useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import AssetDrawer from '@/components/AssetDrawer'
import { AreaSpark } from '@/components/AreaSpark'
import { Section } from '@/components/Section'
import { formatMoney, formatPct, num, pctCls } from '@/lib/format'
import { headRowCls, tdCls, thCls } from '@/lib/tableStyles'
import { catOf } from '@/lib/assetColors'
import { DeltaChip } from '@/components/DeltaChip'
import { cn } from '@/lib/utils'

// Sarrafiye ağırlıkları — gram fiyatından türetilir, ayrı veri kaynağı yok.
// Milyem: külçe dışındaki ürünler 22 ayar (0.916) ve gram karşılıkları standarttır.
const GOLD_UNITS = [
  { key: 'gram', labelKey: 'goldfx.gram', grams: 1, purity: 1 },
  { key: 'quarter', labelKey: 'goldfx.quarter', grams: 1.75, purity: 0.916 },
  { key: 'half', labelKey: 'goldfx.half', grams: 3.5, purity: 0.916 },
  { key: 'full', labelKey: 'goldfx.full', grams: 7.0, purity: 0.916 },
  { key: 'republic', labelKey: 'goldfx.republic', grams: 7.216, purity: 0.916 },
]

// 30 gün grafiğinde seri renkleri: altın hep altın rengi, kurlar sırayla — yalnız ayırt eder
const FX_COLORS = ['--cat-stock', '--cat-cash', '--cat-index', '--cat-fx']
const seriesColor = (q, i) => `hsl(var(${q.symbol === 'XAU' ? '--cat-gold' : FX_COLORS[i % FX_COLORS.length]}))`

const nameOf = (q, t) => (q.symbol === 'XAU' ? t('pick.gold') : q.name || q.symbol)

// 30 günlük değişim: her seri kendi ilk değerine göre % — tek grafikte karşılaştırılabilir
function MonthChart({ strip }) {
  const { t } = useLanguage()
  const series = strip
    .map((q, i) => {
      const s = q.spark ?? []
      if (s.length < 2 || !s[0]) return null
      return { q, color: seriesColor(q, i), pts: s.map((v) => ((v - s[0]) / s[0]) * 100) }
    })
    .filter(Boolean)
  if (series.length === 0) return <p className="py-8 text-center text-micro text-muted-foreground">—</p>

  const all = series.flatMap((x) => x.pts)
  const lo = Math.min(0, ...all)
  const hi = Math.max(0, ...all)
  const y = (v) => 46 - ((v - lo) / (hi - lo || 1)) * 42
  const path = (pts) => pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * 100).toFixed(2)} ${y(v).toFixed(2)}`).join(' ')

  return (
    <div className="p-4 pt-1">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {series.map(({ q, color, pts }) => {
          const last = pts[pts.length - 1]
          return (
            <span key={q.symbol} className="chip-neutral inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-micro">
              <i className="h-2 w-2 rounded-full" style={{ background: color }} />
              <span className="text-foreground">{nameOf(q, t)}</span>
              <span className={`tabular font-semibold ${pctCls(last)}`}>{formatPct(last)}</span>
            </span>
          )
        })}
      </div>
      <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="h-40 w-full" aria-hidden="true">
        <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="hsl(var(--border))" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
        {series.map(({ q, color, pts }) => (
          <path key={q.symbol} d={path(pts)} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </div>
  )
}

// Altın & Döviz bölümü: kur kutuları (mini grafikli) + sarrafiye + 30 günlük değişim
export default function GoldFxPanel({ strip }) {
  const { t } = useLanguage()
  const [drawer, setDrawer] = useState(null)
  const gold = strip.find((q) => q.symbol === 'XAU')

  const open = (q) =>
    setDrawer({
      symbol: q.symbol,
      market: '',
      isMarketQuote: true,
      assetType: q.symbol === 'XAU' ? 'Gold' : 'Currency',
      nativeCurrency: 'TRY',
      nativePrice: q.price,
      previousClose: q.previousClose,
      priceAvailable: true,
    })

  return (
    <div className="space-y-4">
      <div>
        <div className="label mb-2 text-muted-foreground">{t('goldfx.rates')}</div>
        {/* Mobilde 2×2 — dört kur ilk ekrana sığar */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {strip.map((q) => (
              <button
                key={q.symbol}
                onClick={() => open(q)}
                className="press flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-left shadow-card hover:border-input"
              >
                <span className="flex items-start justify-between gap-2 px-4 pt-4">
                  <span className="label truncate text-muted-foreground">{nameOf(q, t)}</span>
                  {q.changePercent != null && <DeltaChip value={q.changePercent} />}
                </span>
                <span className="tabular truncate px-4 pt-1 text-figure font-bold text-foreground">{formatMoney(q.price)}</span>
                <AreaSpark values={q.spark ?? []} color={catOf(q.symbol === 'XAU' ? 'Gold' : 'Currency').color} className="mt-2 h-10 w-full" />
              </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Sarrafiye — gram fiyatından hesaplanır */}
        <Section title={t('goldfx.units')} meta={t('goldfx.derivedNote')}>
          {gold ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-ui">
                <thead>
                  <tr className={headRowCls}>
                    <th className={thCls}>{t('goldfx.unit')}</th>
                    <th className={cn(thCls, 'text-right')}>{t('assets.grams')}</th>
                    <th className={cn(thCls, 'text-right')}>{t('goldfx.approxValue')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {GOLD_UNITS.map((u) => (
                    <tr key={u.key}>
                      <td className={cn(tdCls, 'text-foreground')}>{t(u.labelKey)}</td>
                      <td className={cn(tdCls, 'tabular text-right text-muted-foreground')}>{num(u.grams, 3)}</td>
                      <td className={cn(tdCls, 'tabular text-right font-semibold text-foreground')}>
                        {formatMoney(gold.price * u.grams * u.purity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-8 text-center text-micro text-muted-foreground">—</p>
          )}
        </Section>

        <Section title={t('goldfx.month')} meta={t('goldfx.monthNote')}>
          <MonthChart strip={strip} />
        </Section>
      </div>

      {drawer && <AssetDrawer holding={drawer} onClose={() => setDrawer(null)} onSell={() => {}} />}
    </div>
  )
}
