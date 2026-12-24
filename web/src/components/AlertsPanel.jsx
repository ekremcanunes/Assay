import { Loader2, Trash2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAlerts, useRemoveAlert } from '@/hooks/queries'
import AlertButton from '@/components/AlertButton'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { num } from '@/components/market/marketFormat'
import { apiErrorMessage } from '@/lib/apiError'
import { catOf } from '@/lib/assetColors'
import { currencySign, labelOf } from '@/lib/instrument'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Fiyat alarmları listesi: bekleyenler, altında tetiklenenler. Kontrolü sunucu yapar (5 dakikada bir).
export default function AlertsPanel() {
  const { t, lang } = useLanguage()
  const { data: alerts = [], isLoading, isError } = useAlerts()
  const remove = useRemoveAlert()
  const waiting = alerts.filter((a) => !a.triggeredAt).length
  const when = (iso) => new Date(iso).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <Section
      title={t('alert.list')}
      meta={waiting > 0 ? t('alert.waitingN').replace('{n}', waiting) : null}
      action={<AlertButton className="h-11 md:h-9" />}
    >
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('alert.loadError')}</p>
      ) : alerts.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('alert.empty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {alerts.map((a) => {
            const cat = catOf(a.assetType)
            const sign = currencySign(a.currency)
            const busy = remove.isPending && remove.variables === a.id
            return (
              <li key={a.id} className="flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-2">
                <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ui font-bold', cat.tint, cat.text)}>
                  {(a.assetType === 'Gold' ? 'AU' : a.symbol).slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold text-foreground">{labelOf(a, t)}</span>
                  <span className="tabular block text-micro text-muted-foreground">
                    {a.triggeredAt
                      ? t('alert.triggered').replace('{date}', when(a.triggeredAt)).replace('{price}', `${num(a.triggeredPrice)} ${sign}`)
                      : t('alert.created').replace('{price}', `${num(a.priceAtCreate)} ${sign}`)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn('tabular block text-body font-semibold', a.triggeredAt ? 'text-muted-foreground' : 'text-foreground')}>{num(a.targetPrice)} {sign}</span>
                  <span className="block text-micro text-muted-foreground">{t(a.direction === 'Above' ? 'alert.dirAbove' : 'alert.dirBelow')}</span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove.mutate(a.id, { onError: (err) => toast.error(apiErrorMessage(err, t)) })}
                  aria-label={t('alert.remove').replace('{name}', labelOf(a, t))}
                  className="press grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
