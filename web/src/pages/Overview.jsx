import { useNavigate } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useDashboard, useHoldings, useMarketOverview, useRecentTransactions } from '@/hooks/queries'
import { Skeleton } from '@/components/ui/skeleton'
import { Page, GhostAction, PrimaryAction } from '@/components/Page'
import { Section, SectionLink } from '@/components/Section'
import { AreaSpark } from '@/components/AreaSpark'
import { catOf } from '@/lib/assetColors'
import { summarizeCategories, CATEGORY_TYPES } from '@/lib/portfolioCategories'
import { splitQuantities } from '@/lib/split'
import { formatMoney, formatPct, formatQuantity, formatShare, formatSignedMoney, num, pctCls } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { headRowCls, tdCls, thCls } from '@/lib/tableStyles'
import { cn } from '@/lib/utils'
import { SymbolBadge } from '@/components/SymbolBadge'
import { ArrowRight, Plus } from 'lucide-react'

const formatTry = (v) => formatMoney(v, 'TRY', 0)

const CATEGORY_LABELS = { Stock: 'assets.stock', Currency: 'assets.currency', Gold: 'assets.gold' }
const TOP_HOLDINGS = 5

// Genel Bakış (A · Pano): 2×2 bilgi kartı (net varlık + dağılım, piyasa, en büyük varlıklar, son işlemler).
// Amaç: masaüstünde sayfa kaydırılmadan tek ekrana sığsın. lg altında tek sütun. Soru sorma AskPanel'dedir.
// Hepsi mevcut uçlardan gelir. Günlük değişim ve toplam K/Z için dashboard API'sinde alan yok (sonraki adım).
export default function Overview() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const { data: dashboard, isLoading } = useDashboard()
  const { data: holdings = [], isLoading: holdingsLoading } = useHoldings()

  const total = dashboard?.totalValueInTry ?? 0
  const count = dashboard?.assetCount ?? 0
  // Kategoriler Portföy sayfasıyla aynı hesaptan: değer, pay, K/Z %
  const cats = summarizeCategories(holdings, CATEGORY_TYPES)
    .map((c) => ({ ...c, ...catOf(c.key), label: t(CATEGORY_LABELS[c.key]) }))
    .sort((a, b) => b.value - a.value)

  return (
    <Page
      title={t('overview.title')}
      meta={t('overview.meta')}
      actions={
        <>
          {/* Telefonda yok: alt çubuktaki Portföy aynı sayfayı açar, başlığa yer kalır */}
          <GhostAction className="hidden sm:inline-flex" onClick={() => navigate('/assets')}>
            {t('overview.allAssets')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </GhostAction>
          <PrimaryAction onClick={() => navigate('/assets/buy')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('assets.buy')}
          </PrimaryAction>
        </>
      }
    >
      {isLoading || holdingsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <div className="grid content-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {/* Ana KPI: net varlık + dağılım (renk yalnızca ayırt eder) */}
          <section className="rounded-xl border border-border bg-card p-4 shadow-card">
            <div className="label text-muted-foreground">{t('overview.netWorth')}</div>
            <div className="tabular my-1 text-title font-bold text-foreground">{formatTry(total)}</div>
            <div className="tabular text-micro font-medium text-muted-foreground">
              {count} {t('overview.assetCount')}
            </div>

            <div className="mt-5 flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-secondary">
              {cats.filter((c) => c.share > 0).map((c) => (
                <div key={c.key} className={`h-full ${c.dot}`} style={{ width: `${c.share * 100}%` }} />
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-4">
              {cats.map((c) => (
                <div key={c.key} className="min-w-0">
                  <div className="tabular flex items-center gap-1.5 text-micro text-muted-foreground">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${c.dot}`} />
                    <span className="truncate">{c.label} · {formatShare(c.share * 100)}</span>
                  </div>
                  <div className="tabular truncate text-body font-semibold text-foreground">{formatTry(c.value)}</div>
                  {c.changePct != null && (
                    <div className={`tabular text-micro font-semibold ${pctCls(c.changePct)}`}>{formatPct(c.changePct)}</div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <MarketCard />
          <TopHoldings holdings={holdings} total={total} />
          <RecentTransactions />
        </div>
      )}
    </Page>
  )
}

// Piyasa özeti: BIST 100, USD/TRY, gram altın — Piyasa sayfasıyla aynı sorgu (önbellek ortak)
function MarketCard() {
  const { t } = useLanguage()
  const { data } = useMarketOverview()
  const rows = [
    { label: 'BIST 100', type: 'Index', q: data?.indices?.find((i) => i.symbol === 'XU100.IS') },
    { label: 'USD/TRY', type: 'Currency', q: data?.strip?.find((q) => q.symbol === 'USD') },
    { label: t('overview.gramGold'), type: 'Gold', q: data?.strip?.find((q) => q.symbol === 'XAU') },
  ].filter((r) => r.q)

  return (
    <Section
      title={t('overview.market')}
      action={<SectionLink to="/market">{t('overview.goToMarket')}</SectionLink>}
    >
      <div className="px-4 pb-2">
        {rows.length === 0 ? (
          <Skeleton className="mb-2 h-32 w-full" />
        ) : (
          rows.map(({ label, type, q }) => (
            <div key={label} className="flex min-h-[52px] items-center gap-3 border-b border-border py-2 last:border-b-0">
              <div className="min-w-0 flex-1">
                <div className="text-ui font-semibold text-foreground">{label}</div>
                <div className="tabular text-micro text-muted-foreground">{type === 'Index' ? num(q.price) : formatMoney(q.price)}</div>
              </div>
              <AreaSpark
                values={q.spark ?? []}
                color={catOf(type).color}
                className="h-6 w-16 shrink-0"
              />
              <span className={`tabular w-20 shrink-0 text-right text-ui font-semibold ${pctCls(q.changePercent)}`}>
                {formatPct(q.changePercent)}
              </span>
            </div>
          ))
        )}
      </div>
    </Section>
  )
}

// En büyük varlıklar (değere göre ilk 5). K/Z alış para birimindedir (USD ile alınan USD gösterir).
function TopHoldings({ holdings, total }) {
  const { t } = useLanguage()
  const top = [...holdings].sort((a, b) => (b.valueInTry ?? 0) - (a.valueInTry ?? 0)).slice(0, TOP_HOLDINGS)

  return (
    <Section
      title={t('overview.holdings')}
      meta={t('overview.byValue')}
      action={<SectionLink to="/assets">{t('overview.all')}</SectionLink>}
    >
      {top.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('portfolio.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="tabular w-full text-ui">
            <thead>
              <tr className={cn(headRowCls, 'text-right')}>
                <th className={cn(thCls, 'text-left')}>{t('overview.colAsset')}</th>
                <th className={cn(thCls, 'hidden md:table-cell')}>{t('overview.colQty')}</th>
                <th className={thCls}>{t('overview.colValue')}</th>
                <th className={cn(thCls, 'hidden sm:table-cell')}>{t('overview.colShare')}</th>
                <th className={thCls}>{t('overview.colPl')}</th>
              </tr>
            </thead>
            <tbody className="text-right">
              {top.map((h) => {
                const pl = h.unrealizedProfitLoss
                return (
                  <tr key={h.id} className="border-t border-border">
                    <td className={cn(tdCls, 'text-left')}>
                      <div className="flex items-center gap-2.5">
                        <SymbolBadge symbol={h.symbol} assetType={h.assetType} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">{h.symbol}</div>
                          <div className="truncate text-micro text-foreground">{t(CATEGORY_LABELS[h.assetType] ?? 'assets.currency')}</div>
                        </div>
                      </div>
                    </td>
                    <td className={cn(tdCls, 'hidden text-foreground md:table-cell')}>{formatQuantity(h.quantity)}</td>
                    <td className={cn(tdCls, 'font-semibold text-foreground')}>{h.priceAvailable ? formatTry(h.valueInTry) : '—'}</td>
                    <td className={cn(tdCls, 'hidden text-muted-foreground sm:table-cell')}>
                      {total > 0 && h.priceAvailable ? formatShare((h.valueInTry / total) * 100) : '—'}
                    </td>
                    <td className={cn(tdCls, 'font-semibold', pl > 0 ? 'text-up' : pl < 0 ? 'text-down' : 'text-muted-foreground')}>
                      {formatSignedMoney(pl, h.currency)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

const TX_LABELS = { AssetBuy: 'overview.txBuy', AssetSell: 'overview.txSell', AssetSplit: 'overview.txSplit' }
const splitText = (tx) => {
  const { before, after } = splitQuantities(tx)
  return `${formatQuantity(before)} → ${formatQuantity(after)}`
}

// Son işlemler: en yeni 5 alış/satış/bölünme
function RecentTransactions() {
  const { t, lang } = useLanguage()
  const { data: items = [], isLoading } = useRecentTransactions(5)

  return (
    <Section
      title={t('overview.recent')}
      action={<SectionLink to="/assets">{t('overview.all')}</SectionLink>}
    >
      <div className="px-4 pb-2">
        {isLoading ? (
          <Skeleton className="mb-2 h-40 w-full" />
        ) : items.length === 0 ? (
          <p className="pb-2 text-ui text-muted-foreground">{t('overview.noTx')}</p>
        ) : (
          items.map((tx) => (
            <div key={tx.id} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
              <div className="min-w-0">
                <div className="truncate text-ui font-semibold text-foreground">
                  {t(TX_LABELS[tx.type]).replace('{symbol}', tx.symbol ?? '')}
                </div>
                <div className="tabular truncate text-micro text-muted-foreground">
                  {formatDate(tx.date, lang, 'short')}
                  {tx.quantity != null && tx.unitPrice != null && ` · ${formatQuantity(tx.quantity)} × ${formatMoney(tx.unitPrice, tx.currency)}`}
                  {tx.type === 'AssetSplit' && ` · ${splitText(tx)}`}
                </div>
              </div>
              {/* Bölünmede para hareketi yok, tutar yazılmaz */}
              {tx.type !== 'AssetSplit' && (
                <div className="tabular shrink-0 text-ui font-semibold text-foreground">{formatMoney(tx.amount, tx.currency)}</div>
              )}
            </div>
          ))
        )}
      </div>
    </Section>
  )
}
