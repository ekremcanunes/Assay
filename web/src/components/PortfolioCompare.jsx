import { useLanguage } from '@/contexts/LanguageContext'
import { usePortfolioComparison } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const BARS = { gold: 'bg-cat-gold', usd: 'bg-cat-fx', bist100: 'bg-cat-index' }
const tl = (v) => formatMoney(v, 'TRY', 0)

// "Aynı parayla başka bir şey alsaydın": Varlık takibi'ndeki kayıtların bugünkü değeri ile aynı günlerde aynı tutarla
// alınmış altın, dolar ve BIST 100. Hesap sunucuda (PortfolioComparer).
export default function PortfolioCompare() {
  const { t } = useLanguage()
  const { data, isLoading, isError } = usePortfolioComparison()
  if (isLoading) return <Skeleton className="h-64 w-full" />
  if (isError) return <Section title={t('pc.title')}><p className="px-4 pb-4 text-ui text-muted-foreground">{t('pc.error')}</p></Section>
  // Hiç işlem yoksa kart görünmez; işlem var ama hepsi dışarıda kaldıysa sebebi yazılır
  if (!data.benchmarks.length && !data.excluded.length) return null

  const rows = [{ key: 'mine', value: data.portfolioValue }, ...data.benchmarks]
  const max = Math.max(...rows.map((r) => r.value ?? 0), data.netInvested, 1)

  return (
    <Section title={t('pc.title')} bodyClassName="px-4 pb-4">
      {data.benchmarks.length > 0 && (
        <>
          <p className="tabular text-ui text-muted-foreground">{t('pc.invested').replace('{amount}', tl(data.netInvested))}</p>
          <ul className="mt-3 space-y-3">
            {rows.map((r) => {
              const diff = r.key === 'mine' || r.value == null ? null : r.value - data.portfolioValue
              return (
                <li key={r.key}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className={cn('text-ui text-foreground', r.key === 'mine' ? 'font-bold' : 'font-medium')}>{t(`pc.${r.key}`)}</span>
                    <span className="tabular text-ui">
                      {diff != null && <span className="mr-2 text-muted-foreground">{t(diff >= 0 ? 'pc.more' : 'pc.less').replace('{amount}', tl(Math.abs(diff)))}</span>}
                      <span className="font-bold text-foreground">{r.value == null ? '—' : tl(r.value)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className={cn('h-full rounded-full', r.key === 'mine' ? 'bg-foreground' : BARS[r.key])} style={{ width: `${((r.value ?? 0) / max) * 100}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {data.excluded.length > 0 && <p className="mt-3 text-ui text-warn">{t('pc.excluded').replace('{list}', data.excluded.join(', '))}</p>}
      <p className="mt-3 text-micro text-muted-foreground">{t('pc.note')}</p>
    </Section>
  )
}
