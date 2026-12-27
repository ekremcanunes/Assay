import { cn } from '@/lib/utils'

const SIZES = { sm: 'px-3 text-micro', md: 'px-4 text-ui' }

// Hap düğme (DESIGN.md BL-12). selected verilirse seçim düğmesidir; verilmezse alanı dolduran kısa yoldur.
// sm: hazır tutar ve oran. md: varlık, döviz, para birimi.
export function Pill({ selected, size = 'md', className, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn('press tabular h-11 shrink-0 whitespace-nowrap rounded-full border disabled:opacity-50 md:h-9', SIZES[size],
        selected ? 'border-primary/30 bg-primary/10 font-semibold text-primary' : 'border-border bg-card text-foreground hover:bg-secondary', className)}
      {...props}
    />
  )
}
