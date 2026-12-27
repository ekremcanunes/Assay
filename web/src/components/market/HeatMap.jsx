import { useLanguage } from '@/contexts/LanguageContext'
import { cn } from '@/lib/utils'
import { heatFill, HEAT_MAX } from './heatFill'
import { formatMoney, formatPct } from '@/lib/format'

// Isı haritası: her hisse eşit kutu, renk günlük değişim. Kutu boyu bilgi taşımaz (piyasa değeri verimiz yok, VR-01).
export default function HeatMap({ stocks, isSelected, onOpen }) {
  const { t } = useLanguage()
  return (
    <div className="border-t border-border p-4">
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-[repeat(auto-fill,minmax(80px,1fr))]">
        {stocks.map((s) => (
          <button
            key={s.symbol}
            type="button"
            onClick={() => onOpen(s)}
            aria-label={`${s.symbol}, ${s.name}, ${formatMoney(s.price)}, ${formatPct(s.changePercent)}`}
            style={{ background: heatFill(s.changePercent) }}
            className={cn(
              'press flex h-16 min-w-0 flex-col items-center justify-center rounded-lg border hover:border-foreground/40',
              isSelected(s) ? 'border-primary' : 'border-transparent'
            )}
          >
            <span className="max-w-full truncate text-ui font-bold text-foreground">{s.symbol}</span>
            <span className="tabular text-micro font-semibold text-foreground">{formatPct(s.changePercent)}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-micro text-muted-foreground">
        <span className="tabular">−%{HEAT_MAX}</span>
        <span className="flex gap-0.5" aria-hidden="true">
          {[-5, -3, -1, 0, 1, 3, 5].map((v) => <i key={v} className="h-2.5 w-5 rounded-sm" style={{ background: heatFill(v) }} />)}
        </span>
        <span className="tabular">+%{HEAT_MAX}</span>
        <span>{t('heat.legend')}</span>
      </div>
    </div>
  )
}
