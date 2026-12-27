import { useRef, useState } from 'react'
import { Bell, Loader2, Trash2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAlerts, useRemoveAlert } from '@/hooks/queries'
import { AlertModal } from '@/components/AlertButton'
import { GhostAction } from '@/components/Page'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { SymbolBadge } from '@/components/SymbolBadge'
import { apiErrorMessage } from '@/lib/apiError'
import { labelOf } from '@/lib/instrument'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Sayfa başlığındaki zil: bekleyen alarm sayısı; basınca alarm listesi, oradan yeni alarm.
// İzleme listesi, Piyasa ve Sanal borsa ortak kullanır. symbol: sayfada seçili BIST hissesi, yeni alarmda seçili gelir.
export default function AlertsButton({ symbol }) {
  const { t } = useLanguage()
  const { data: alerts = [] } = useAlerts()
  const [view, setView] = useState(null) // null | 'list' | 'new'
  const bellRef = useRef(null)
  const waiting = alerts.filter((a) => !a.triggeredAt).length
  // İki pencere birbirinin yerine geçer; açan düğme silinmiş olabilir. Kapanınca odak zile döner (MB-08)
  const close = () => { setView(null); bellRef.current?.focus() }
  return (
    <>
      <GhostAction ref={bellRef} className="min-w-11 justify-center" onClick={() => setView('list')} aria-haspopup="dialog" aria-label={waiting > 0 ? `${t('alert.list')}, ${t('alert.waitingN').replace('{n}', waiting)}` : t('alert.list')}>
        <Bell className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">{t('alert.short')}</span>
        {waiting > 0 && <span className="tabular font-semibold text-foreground">{waiting}</span>}
      </GhostAction>
      {view === 'list' && <AlertsModal waiting={waiting} onClose={close} onNew={() => setView('new')} />}
      {view === 'new' && <AlertModal initial={symbol ? { assetType: 'Stock', market: 'BIST', symbol } : null} onClose={() => setView('list')} />}
    </>
  )
}

// Bekleyenler, altında tetiklenenler. Kontrolü sunucu yapar (5 dakikada bir).
function AlertsModal({ waiting, onClose, onNew }) {
  const { t, lang } = useLanguage()
  const { data: alerts = [], isLoading, isError } = useAlerts()
  const remove = useRemoveAlert()

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth="max-w-lg"
      title={t('alert.list')}
      subtitle={waiting > 0 ? <span className="tabular">{t('alert.waitingN').replace('{n}', waiting)}</span> : null}
      actions={
        <>
          <Button type="button" variant="outline" className="h-12 flex-1" onClick={onClose}>{t('common.close')}</Button>
          <Button type="button" className="h-12 flex-1" onClick={onNew}><Bell className="h-4 w-4" aria-hidden="true" />{t('alert.add')}</Button>
        </>
      }
    >
      {isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : isError ? (
        <p className="text-ui text-muted-foreground">{t('alert.loadError')}</p>
      ) : alerts.length === 0 ? (
        <p className="text-ui text-muted-foreground">{t('alert.empty')}</p>
      ) : (
        <ul className="scroll-quiet max-h-[50dvh] divide-y divide-border overflow-y-auto overscroll-contain border-y border-border">
          {alerts.map((a) => {
            const busy = remove.isPending && remove.variables === a.id
            return (
              <li key={a.id} className="flex min-h-[64px] items-center gap-3 py-2">
                <SymbolBadge symbol={a.symbol} assetType={a.assetType} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold text-foreground">{labelOf(a, t)}</span>
                  <span className="tabular block text-micro text-muted-foreground">
                    {a.triggeredAt
                      ? t('alert.triggered').replace('{date}', formatDate(a.triggeredAt, lang, 'dateTime')).replace('{price}', formatMoney(a.triggeredPrice, a.currency))
                      : t('alert.created').replace('{price}', formatMoney(a.priceAtCreate, a.currency))}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn('tabular block text-body font-semibold', a.triggeredAt ? 'text-muted-foreground' : 'text-foreground')}>{formatMoney(a.targetPrice, a.currency)}</span>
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
    </Modal>
  )
}
