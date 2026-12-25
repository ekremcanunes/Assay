import { useLanguage } from '@/contexts/LanguageContext'
import { useMovements } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { useDateTime } from '@/hooks/useDateTime'
import { formatMoney } from '@/lib/format'

// Kullanılabilir bakiyeyi değiştiren hareketler (defterden). Renk yok: giriş ve çıkış kâr/zarar değildir (IL-04).
export default function MovementList() {
  const { t } = useLanguage()
  const when = useDateTime()
  const { data: movements = [], isLoading, isError } = useMovements()

  return (
    <Section title={t('wallet.movements')}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.loadError')}</p>
      ) : movements.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.movementsEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {movements.map((m) => (
            <li key={m.id} className="flex min-h-[56px] items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-body text-foreground">{t(`wallet.kind.${m.kind}`)}</span>
                <span className="tabular block text-micro text-muted-foreground">{when(m.createdAt)}</span>
              </span>
              <span className="shrink-0 text-right">
                {m.amounts.map((a) => (
                  <span key={a.currency} className="tabular block text-body font-semibold text-foreground">
                    {a.amount > 0 ? '+' : '−'}{formatMoney(Math.abs(a.amount), a.currency)}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
