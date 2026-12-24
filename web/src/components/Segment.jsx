import { cn } from '@/lib/utils'

// Tek seçimli segment (DESIGN.md BL-10, BL-11). options: [[değer, etiket]]
export function Segment({ label, options, value, onChange, className }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex max-w-full gap-0.5 overflow-x-auto rounded-[10px] bg-secondary p-1', className)}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cn('h-11 flex-1 whitespace-nowrap rounded-lg border px-3 text-micro md:h-8',
            value === key ? 'border-border bg-card font-bold text-foreground shadow-card' : 'border-transparent font-medium text-muted-foreground hover:text-foreground')}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
