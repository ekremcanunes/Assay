import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { usePortfolioSummary } from '@/hooks/usePortfolioSummary'
import { Page, PrimaryAction } from '@/components/Page'
import { CategoryCard } from '@/components/CategoryCard'
import PortfolioCompare from '@/components/PortfolioCompare'
import RecentTransactions from '@/components/RecentTransactions'
import HoldingsList from '@/components/HoldingsList'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney, formatPct, pctCls } from '@/lib/format'
import { slugOf, trackPath } from '@/lib/portfolioCategories'
import { Plus } from 'lucide-react'

// Varlık takibi (/tracking): başka yerde alınanların elle tutulan kaydı. Cüzdana ve Portföy'e (sanal hesap) dokunmaz.
// Kategori kartları alt alta (md+ yan yana), altında tüm varlıklar, kıyas ve son işlemler.
// Karta dokununca kart /tracking/<kategori> detayına büyür (View Transitions).
export default function Tracking() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { holdings, isLoading, error, total, totalPct, categories } = usePortfolioSummary()

  // Eski ?tab=Gold linkleri → /tracking/gold
  const legacy = slugOf(params.get('tab'))
  if (legacy) return <Navigate to={`/tracking/${legacy}`} replace />

  return (
    <Page
      title={t('nav.tracking')}
      meta={
        <>
          <div>{t('track.meta')}</div>
          <div className="tabular mt-1">
            <span className="font-semibold text-foreground">{formatMoney(total, 'TRY', 0)}</span>{' '}
            <span className={pctCls(totalPct)}>{formatPct(totalPct)}</span>
          </div>
        </>
      }
      actions={
        <PrimaryAction onClick={() => navigate(trackPath())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('assets.buy')}
        </PrimaryAction>
      }
    >
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-44 w-full" />)}
        </div>
      ) : (
        <div className="space-y-4">
          <section>
            <div className="mb-2 label text-muted-foreground">{t('overview.allocation')}</div>
            <div className="grid gap-4 md:grid-cols-3">
              {categories.map((c) => (
                <CategoryCard
                  key={c.key}
                  summary={c}
                  onOpen={() => navigate(`/tracking/${slugOf(c.key)}`, { viewTransition: true })}
                />
              ))}
            </div>
          </section>
          <HoldingsList holdings={holdings} isLoading={isLoading} queryError={error} />
          <PortfolioCompare />
          <RecentTransactions />
        </div>
      )}
    </Page>
  )
}
