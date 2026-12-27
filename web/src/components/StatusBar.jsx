import { useLanguage } from '@/contexts/LanguageContext'
import { useMarketOverview } from '@/hooks/queries'
import { sessionOf, formatAsOf } from '@/lib/marketSession'
import { cn } from '@/lib/utils'

// Panelin en üstündeki ince şerit (md+): BIST seansı (Yahoo seans sınırları + anlık saat) ve fiyatların gerçek zamanı.
// Sistem bilgisi Ayarlar sayfasındadır (SystemStatus). Nokta nötrdür: borsanın kapalı olması zarar değildir (IL-04).
export function StatusBar({ now }) {
  const { t, lang } = useLanguage()
  const { data: market } = useMarketOverview()

  const bist100 = market?.indices?.find((i) => i.symbol === 'XU100.IS')
  const { open, asOf } = sessionOf(bist100, now)

  return (
    <div className="tabular hidden border-b border-border px-8 text-micro md:block">
      <div className="mx-auto flex h-9 max-w-screen-2xl items-center gap-5">
      {open != null && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-foreground">
          <i className={cn('h-1.5 w-1.5 shrink-0 rounded-full', open ? 'bg-foreground' : 'bg-input')} aria-hidden="true" />
          {open ? t('status.bistOpen') : t('status.bistClosed')}
        </span>
      )}
      {asOf && (
        <span className="whitespace-nowrap text-muted-foreground">
          {t('status.pricesAsOf').replace('{time}', formatAsOf(asOf, now, lang))} · {t('market.delayShort')}
        </span>
      )}
      </div>
    </div>
  )
}
