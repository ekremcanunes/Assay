import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

// Bir işin adımları, soldan sağa. steps: [{ label, note, state }], state: done | current | todo | failed
export default function Steps({ steps }) {
  return (
    <ol className="flex">
      {steps.map((s, i) => (
        <li key={s.label} aria-current={s.state === 'current' ? 'step' : undefined} className="relative min-w-0 flex-1 pr-2 last:flex-none last:pr-0">
          {i < steps.length - 1 && (
            <span className={cn('absolute left-6 right-1 top-2.5 h-px', s.state === 'done' ? 'bg-foreground' : 'bg-input')} aria-hidden="true" />
          )}
          <span
            className={cn('grid h-5 w-5 place-items-center rounded-full border',
              s.state === 'done' && 'border-foreground bg-foreground text-card',
              s.state === 'current' && 'border-foreground bg-card',
              s.state === 'todo' && 'border-input bg-card',
              s.state === 'failed' && 'border-destructive bg-card text-destructive')}
            aria-hidden="true"
          >
            {s.state === 'done' && <Check className="h-3 w-3" />}
            {s.state === 'failed' && <X className="h-3 w-3" />}
            {s.state === 'current' && <span className="h-2 w-2 animate-pulse rounded-full bg-foreground motion-reduce:animate-none" />}
          </span>
          <span className={cn('mt-1.5 block text-micro', s.state === 'todo' ? 'text-muted-foreground' : 'font-semibold text-foreground')}>{s.label}</span>
          {s.note && <span className="tabular block text-micro text-muted-foreground">{s.note}</span>}
        </li>
      ))}
    </ol>
  )
}
