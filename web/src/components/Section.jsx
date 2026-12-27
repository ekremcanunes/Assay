import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

// Bir içerik bloğu: başlık + meta + sağda aksiyon, altında gövde. Beyaz kart + hairline + hafif ambient gölge.
export function Section({ title, meta, action, className, bodyClassName, children }) {
  return (
    <section className={cn('overflow-hidden rounded-xl border border-border bg-card shadow-card', className)}>
      {(title || action) && (
        <div className="flex min-h-[44px] items-center gap-3 px-4 pb-2 pt-4">
          {title && <h2 className="font-display text-body font-semibold text-foreground">{title}</h2>}
          {meta && <span className="tabular text-micro font-medium text-muted-foreground">{meta}</span>}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      <div className={cn(bodyClassName)}>{children}</div>
    </section>
  )
}

// Kart başlığındaki "Tümü" bağlantısı. Telefonda dokunma alanı 44px; eksi pay başlık satırını uzatmaz.
export function SectionLink({ to, children }) {
  return (
    <Link to={to} className="-my-2 inline-flex min-h-11 items-center text-ui font-semibold text-primary hover:underline md:my-0 md:min-h-0">{children}</Link>
  )
}
