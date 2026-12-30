import { useNavigate } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { isActiveOrder, useInstrumentNames, useMarketOverview, useOrders, usePositions } from '@/hooks/queries'
import { useAccount } from '@/hooks/useAccount'
import { Skeleton } from '@/components/ui/skeleton'
import { Page, PrimaryAction } from '@/components/Page'
import { Section, SectionLink } from '@/components/Section'
import { AreaSpark } from '@/components/AreaSpark'
import AccountCard, { Figure } from '@/components/trading/AccountCard'
import { catOf } from '@/lib/assetColors'
import { formatMoney, formatPct, formatShare, formatSignedMoney, num, pctCls } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { headRowCls, tdCls, thCls } from '@/lib/tableStyles'
import { cn } from '@/lib/utils'
import { SymbolBadge } from '@/components/SymbolBadge'
import { Plus } from 'lucide-react'

const TOP_POSITIONS = 5
const RECENT_ORDERS = 5

// Genel bakış: sanal hesabın özeti, 2×2 bilgi kartı (hesap değeri + dağılım, piyasa, en büyük hisseler, son emirler).
// Amaç: masaüstünde sayfa kaydırılmadan tek ekrana sığsın. lg altında tek sütun. Soru sorma AskPanel'dedir.
// Sayılar Portföy ile aynı hesaptan gelir (useAccount). Varlık takibi'nin sayıları buraya girmez.
export default function Overview() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const account = useAccount()

  return (
    <Page
      title={t('overview.title')}
      meta={t('overview.meta')}
      actions={
        <PrimaryAction onClick={() => navigate('/portfolio')}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('trade.buy')}
        </PrimaryAction>
      }
    >
      <div className="grid content-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <AccountCard account={account}>
          <dl><Figure label={t('trade.dayChange')} value={account.dayChange} /></dl>
        </AccountCard>
        <MarketCard />
        <TopPositions />
        <RecentOrders />
      </div>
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

// En büyük hisseler (değere göre ilk 5). Pay, Portföy'deki gibi hisselerin toplamına göredir; nakit dahil değildir.
function TopPositions() {
  const { t } = useLanguage()
  const { data: positions = [], isLoading, isError } = usePositions()
  const valueOf = (p) => (p.price == null ? null : p.price * p.quantity)
  const total = positions.reduce((sum, p) => sum + (valueOf(p) ?? 0), 0)
  const top = [...positions].sort((a, b) => (valueOf(b) ?? 0) - (valueOf(a) ?? 0)).slice(0, TOP_POSITIONS)
  const names = useInstrumentNames('BIST', top.map((p) => p.symbol))

  return (
    <Section
      title={t('trade.stocks')}
      meta={t('overview.byValue')}
      action={<SectionLink to="/portfolio">{t('overview.all')}</SectionLink>}
    >
      {isLoading ? (
        <div className="px-4 pb-4"><Skeleton className="h-40 w-full" /></div>
      ) : top.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t(isError ? 'trade.loadError' : 'trade.positionsEmpty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="tabular w-full text-ui">
            <thead>
              <tr className={cn(headRowCls, 'text-right')}>
                <th className={cn(thCls, 'text-left')}>{t('trade.colStock')}</th>
                <th className={cn(thCls, 'hidden md:table-cell')}>{t('trade.quantity')}</th>
                <th className={thCls}>{t('overview.colValue')}</th>
                <th className={cn(thCls, 'hidden sm:table-cell')}>{t('trade.share')}</th>
                <th className={thCls}>{t('overview.colPl')}</th>
              </tr>
            </thead>
            <tbody className="text-right">
              {top.map((p) => {
                const value = valueOf(p)
                const profit = value == null ? null : value - p.averageCost * p.quantity
                return (
                  <tr key={p.symbol} className="border-t border-border">
                    <td className={cn(tdCls, 'text-left')}>
                      <div className="flex items-center gap-2.5">
                        <SymbolBadge symbol={p.symbol} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">{p.symbol}</div>
                          {names[p.symbol] && <div className="max-w-28 truncate text-micro text-foreground sm:max-w-48">{names[p.symbol]}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={cn(tdCls, 'hidden text-foreground md:table-cell')}>{num(p.quantity, 0)}</td>
                    <td className={cn(tdCls, 'font-semibold text-foreground')}>{formatMoney(value, 'TRY', 0)}</td>
                    <td className={cn(tdCls, 'hidden text-muted-foreground sm:table-cell')}>
                      {value == null || total === 0 ? '—' : formatShare((value / total) * 100)}
                    </td>
                    <td className={cn(tdCls, 'font-semibold', pctCls(profit))}>{formatSignedMoney(profit)}</td>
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

// Son emirler: en yeni 5 emir. Gerçekleşende tutar, ötekilerde durum yazar.
function RecentOrders() {
  const { t, lang } = useLanguage()
  const { data: orders = [], isLoading, isError } = useOrders()

  return (
    <Section
      title={t('overview.recentOrders')}
      action={<SectionLink to="/portfolio">{t('overview.all')}</SectionLink>}
    >
      <div className="px-4 pb-2">
        {isLoading ? (
          <Skeleton className="mb-2 h-40 w-full" />
        ) : orders.length === 0 ? (
          <p className="pb-2 text-ui text-muted-foreground">{t(isError ? 'trade.loadError' : 'overview.noOrders')}</p>
        ) : (
          orders.slice(0, RECENT_ORDERS).map((o) => (
            <div key={o.id} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
              <div className="min-w-0">
                <div className="truncate text-ui font-semibold text-foreground">
                  {o.symbol} <span className="tabular font-normal">{t(o.side === 'Buy' ? 'trade.buyN' : 'trade.sellN').replace('{n}', num(o.quantity, 0))}</span>
                </div>
                <div className="tabular truncate text-micro text-muted-foreground">
                  {formatDate(o.completedAt ?? o.createdAt, lang, 'short')}
                  {o.status === 'Filled' && ` · ${formatMoney(o.price)}`}
                </div>
              </div>
              <div className={cn('tabular shrink-0 text-ui font-semibold', o.status === 'Filled' ? 'text-foreground' : 'text-muted-foreground')}>
                {o.status === 'Filled' ? formatMoney(o.price * o.quantity) : t(isActiveOrder(o) ? 'trade.tabActive' : `trade.status.${o.status}`)}
              </div>
            </div>
          ))
        )}
      </div>
    </Section>
  )
}
