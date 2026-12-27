import { useState } from 'react'
import { Bell, Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAddAlert, useQuote } from '@/hooks/queries'
import InstrumentPicker from '@/components/InstrumentPicker'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { MoneyInput } from '@/components/ui/money-input'
import { Pill } from '@/components/ui/pill'
import { formatMoney, formatPct } from '@/lib/format'
import { apiErrorMessage } from '@/lib/apiError'
import { QUICK, keyOf, labelOf } from '@/lib/instrument'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const STEPS = [-10, -5, 5, 10]

// Varlık sayfasındaki alarm düğmesi. Listeli sayfalarda alarmın yeri başlıktaki AlertsButton'dır (BL-31).
export default function AlertButton({ instrument, iconOnly = false, className }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('alert.add')}
        className={cn(
          'press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-border bg-card font-semibold text-foreground hover:bg-secondary',
          iconOnly ? 'h-12 w-12' : 'h-9 px-3 text-ui',
          className,
        )}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {!iconOnly && t('alert.add')}
      </button>
      {open && <AlertModal instrument={instrument} onClose={() => setOpen(false)} />}
    </>
  )
}

// instrument: yalnız o varlığa kurulur. initial: seçici açık kalır, bu varlık seçili gelir.
export function AlertModal({ instrument, initial, onClose }) {
  const { t } = useLanguage()
  const [picked, setPicked] = useState(instrument ?? initial ?? null)
  const [target, setTarget] = useState('')
  const [error, setError] = useState(null)
  const { data: quote, isLoading } = useQuote(picked?.market, picked?.symbol)
  const add = useAddAlert()

  const price = quote ? (quote.nativeCurrency === 'USD' ? quote.priceInUsd : quote.priceInTry) : null
  const currency = quote?.nativeCurrency || 'TRY'
  const value = Number(target)
  const valid = value > 0 && price != null && value !== price

  const submit = (e) => {
    e.preventDefault()
    if (!valid || add.isPending) return
    setError(null)
    add.mutate({ assetType: picked.assetType, market: picked.market, symbol: picked.symbol, targetPrice: value }, {
      onSuccess: () => {
        toast.success(t('alert.added').replace('{name}', labelOf(picked, t)))
        onClose()
      },
      onError: (err) => setError(apiErrorMessage(err, t)),
    })
  }

  return (
    <Modal open onClose={onClose} title={picked ? t('alert.titleFor').replace('{name}', labelOf(picked, t)) : t('alert.add')}>
      <form onSubmit={submit}>
        {!instrument && (
          <div className="mb-5">
            <InstrumentPicker quick={QUICK} selected={picked ? [keyOf(picked)] : []} onPick={(i) => { setPicked(i); setTarget(''); setError(null) }} />
          </div>
        )}
        {picked && (
          <>
            <p className="text-ui text-muted-foreground">
              {isLoading ? t('common.loading') : price == null ? t('asset.noPrice') : <>{t('alert.now')} <span className="tabular font-semibold text-foreground">{formatMoney(price, currency)}</span></>}
            </p>
            <label htmlFor="alert-target" className="label mb-2 mt-4 block text-muted-foreground">{t('alert.target')}</label>
            <MoneyInput id="alert-target" autoFocus={!!instrument} currency={currency} value={target} onChange={setTarget} maxLength={14} disabled={price == null} />
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {STEPS.map((s) => (
                <Pill key={s} size="sm" disabled={price == null} onClick={() => setTarget((price * (1 + s / 100)).toFixed(2))}>
                  {formatPct(s, 0)}
                </Pill>
              ))}
            </div>
            <p className="tabular mt-4 min-h-10 text-ui text-foreground">
              {valid
                ? t(value > price ? 'alert.above' : 'alert.below').replace('{price}', formatMoney(value, currency)).replace('{pct}', formatPct((value / price - 1) * 100))
                : <span className="text-muted-foreground">{t('alert.hint')}</span>}
            </p>
          </>
        )}
        {error && <p role="alert" className="mt-2 text-ui text-destructive">{error}</p>}
        <div className="mt-4 flex gap-3">
          <Button type="button" variant="outline" className="h-12 flex-1" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" className="h-12 flex-1" disabled={!valid || add.isPending}>
            {add.isPending && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t('alert.add')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
