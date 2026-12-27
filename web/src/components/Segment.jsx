import { cn } from '@/lib/utils'

// Tek seçimli segment (DESIGN.md BL-10, BL-11). options: [[değer, etiket, İkon?]]
// iconOnly: yalnız ikon çizilir; etiket aria-label ve title'da kalır.
export function Segment({ label, options, value, onChange, iconOnly = false, className }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex max-w-full gap-0.5 overflow-x-auto rounded-[10px] bg-secondary p-1', className)}>
      {options.map(([key, text, Icon]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          aria-label={iconOnly ? text : undefined}
          title={iconOnly ? text : undefined}
          onClick={() => onChange(key)}
          className={cn('inline-flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-micro md:h-8',
            value === key ? 'border-border bg-card font-bold text-foreground shadow-card' : 'border-transparent font-medium text-muted-foreground hover:text-foreground')}
        >
          {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {!iconOnly && text}
        </button>
      ))}
    </div>
  )
}
