import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { usePortfolioSummary } from '@/hooks/usePortfolioSummary'
import { usePriceHistory } from '@/hooks/queries'
import { Page, PrimaryAction } from '@/components/Page'
import { StoryHero } from '@/components/StoryHero'
import HoldingsList from '@/components/HoldingsList'
import { formatMoney } from '@/lib/format'
import { catOf } from '@/lib/assetColors'
import { typeOf, trackPath, CATEGORY_SERIES } from '@/lib/portfolioCategories'
import { Plus } from 'lucide-react'

// Kategori detayı (/tracking/gold): kart buraya büyür, altında o kategorinin varlıkları
export default function AssetCategory() {
  const { category } = useParams()
  const type = typeOf(category)
  const { t } = useLanguage()
  const navigate = useNavigate()
  const { holdings, isLoading, error, categories } = usePortfolioSummary()
  const s = CATEGORY_SERIES[type] ?? CATEGORY_SERIES.Stock
  const { data: history } = usePriceHistory(s.market, type ? s.symbol : null, s.assetType, '1y')

  if (!type) return <Navigate to="/tracking" replace />

  const summary = categories.find((c) => c.key === type)
  const name = t(`assets.${type.toLowerCase()}`)

  return (
    <Page
      title={name}
      meta={summary.count ? `${summary.count} ${t('overview.assetCount')}` : t('portfolio.empty')}
      back={{ label: t('nav.tracking'), onClick: () => navigate('/tracking', { viewTransition: true }) }}
      actions={
        <PrimaryAction onClick={() => navigate(trackPath({ type }))}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('assets.buy')}
        </PrimaryAction>
      }
    >
      <div className="space-y-4">
      <StoryHero
        vt={`cat-${category}`}
        label={t('assets.currentValue')}
        value={formatMoney(summary.value, 'TRY', 0)}
        changePct={summary.changePct}
        values={(history?.candles ?? []).map((c) => c.close)}
        color={catOf(type).color}
        seriesLabel={t(`portfolio.series.${type}`)}
      />
      <div className="rise">
        <HoldingsList holdings={holdings.filter((h) => h.assetType === type)} type={type} isLoading={isLoading} queryError={error} />
      </div>
      </div>
    </Page>
  )
}
