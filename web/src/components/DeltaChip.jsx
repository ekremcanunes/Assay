import { cn } from '@/lib/utils'
import { formatPct } from '@/lib/format'

const SIZES = { sm: 'px-1.5 py-0.5 text-micro', md: 'px-2 py-0.5 text-ui' }

// Değişim rozeti (DESIGN.md BL-32). Yalnız kâr/zarar ve fiyat değişimi için; değer yoksa nötr "—".
// sm: liste satırı ve küçük kart. md: büyük fiyatın yanı. children: yüzde yerine yazılacak metin.
export function DeltaChip({ value, size = 'sm', className, children }) {
  return (
    <span className={cn('tabular inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm font-semibold', SIZES[size],
      value == null ? 'chip-neutral' : value >= 0 ? 'chip-up' : 'chip-down', className)}>
      {children ?? formatPct(value)}
    </span>
  )
}
