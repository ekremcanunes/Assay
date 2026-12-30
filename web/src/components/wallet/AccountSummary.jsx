import { ChevronRight } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

// Hesap özeti: toplam, altında dağılım çubuğu ve lejant (BL-15, BL-17). Cüzdan ve Sanal borsa ortak kullanır.
// parts: [{ key, label, value (TL), text, dot, hint, onClick }]; value null ise toplam ve çubuk yazılmaz.
// hint: değerin yanındaki kısa not; onClick: etiket düğme olur. children: sağdaki ek rakamlar.
export default function AccountSummary({ label, parts, loading, note, children }) {
  const known = parts.every((p) => p.value != null)
  const total = known ? parts.reduce((sum, p) => sum + p.value, 0) : null

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h2 className="label text-muted-foreground">{label}</h2>
          {loading ? <Skeleton className="mt-2 h-9 w-44" /> : (
            <div className="tabular mt-1 text-title font-bold text-foreground">{formatMoney(total)}</div>
          )}
          {note && <p className="mt-1 text-micro text-muted-foreground">{note}</p>}
        </div>
        {children}
      </div>
      <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
        {total > 0 && parts.filter((p) => p.value > 0).map((p) => (
          <span key={p.key} className={p.dot} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-8">
        {parts.map((p) => (
          <div key={p.key} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-micro text-muted-foreground">
              <i className={cn('h-2 w-2 shrink-0 rounded-full', p.dot)} aria-hidden="true" />
              {p.onClick ? (
                // Telefonda dokunma alanı 44px; eksi pay satırı uzatmaz
                <button type="button" onClick={p.onClick} className="-my-3.5 inline-flex min-h-11 items-center gap-0.5 hover:text-foreground hover:underline md:my-0 md:min-h-0">
                  {p.label}
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                </button>
              ) : p.label}
            </dt>
            <dd className="tabular mt-0.5 text-body font-semibold text-foreground">
              {loading ? '—' : p.text ?? formatMoney(p.value)}
              {!loading && p.hint && <span className="block text-micro font-normal text-muted-foreground sm:inline"><span className="hidden sm:inline"> · </span>{p.hint}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
