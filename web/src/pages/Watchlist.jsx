import { useState } from 'react'
import { ChartColumn } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { Page, GhostAction } from '@/components/Page'
import AlertsPanel from '@/components/AlertsPanel'
import WatchlistPanel from '@/components/market/WatchlistPanel'
import { cn } from '@/lib/utils'

// İzleme listesi sayfası (/watchlist). İçerik Piyasa · İzlediklerim sekmesiyle aynı bileşen; özet ve fiyat alarmları yalnız burada.
export default function Watchlist() {
  const { t } = useLanguage()
  const [summaryOpen, setSummaryOpen] = useState(false)
  return (
    <Page
      title={t('nav.watchlist')}
      meta={t('watch.meta')}
      actions={
        <GhostAction
          onClick={() => setSummaryOpen((o) => !o)}
          aria-pressed={summaryOpen}
          aria-controls="watch-summary"
          className={cn(summaryOpen && 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/10')}
        >
          <ChartColumn className="h-3.5 w-3.5" aria-hidden="true" />
          {t('watch.summary')}
        </GhostAction>
      }
    >
      {/* Geniş ekranda alarmlar listenin sağında durur; daha dar ekranda altına iner */}
      <div className="space-y-4 2xl:grid 2xl:grid-cols-[minmax(0,48rem)_360px] 2xl:items-start 2xl:gap-6 2xl:space-y-0">
        <WatchlistPanel showSummary={summaryOpen} />
        <div className="max-w-3xl">
          <AlertsPanel />
        </div>
      </div>
    </Page>
  )
}
