import { ArrowDownRight, ArrowUpRight, ChartColumn } from 'lucide-react'
import { compactAmount, formatPct } from '@/lib/format'

// Öne çıkan hisse listeleri. Piyasa'daki kart ve Sanal borsa'daki hisse penceresi ortak kullanır.
export const LISTS = [
  { key: 'up', label: 'market.gainers', short: 'market.rising', Icon: ArrowUpRight, tone: 'text-up', bar: 'bg-up',
    of: (s) => s.changePercent, keep: (v) => v > 0, sort: (a, b) => b - a, show: formatPct },
  { key: 'down', label: 'market.losers', short: 'market.falling', Icon: ArrowDownRight, tone: 'text-down', bar: 'bg-down',
    of: (s) => s.changePercent, keep: (v) => v < 0, sort: (a, b) => a - b, show: formatPct },
  // Hacim TL tutarıyla sıralanır: adet, ucuz hisseyi olduğundan büyük gösterir.
  { key: 'volume', label: 'hl.turnover', short: 'market.volume', Icon: ChartColumn, tone: 'text-muted-foreground', bar: 'bg-muted-foreground/50',
    of: (s) => (s.volume != null ? s.volume * s.price : null), keep: (v) => v > 0, sort: (a, b) => b - a, show: (v) => compactAmount(v) },
]

export const rowsOf = (list, stocks, count) => stocks
  .map((s) => ({ s, v: list.of(s) }))
  .filter((r) => r.v != null && list.keep(r.v))
  .sort((a, b) => list.sort(a.v, b.v))
  .slice(0, count)
