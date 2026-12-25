import { useState } from 'react'
import { ArrowDownToLine, ArrowLeftRight, Lock, LockOpen, TrendingUp } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useMovements } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney } from '@/lib/format'

const KINDS = {
  Deposit: ['deposit', ArrowDownToLine],
  Fx: ['fx', ArrowLeftRight],
  Hold: ['trade', Lock],
  HoldReleased: ['trade', LockOpen],
  BuySettled: ['trade', LockOpen],
  Sale: ['trade', TrendingUp],
}

// Kullanılabilir bakiyeyi değiştiren hareketler (defterden), güne göre gruplu.
// Renk yok: giriş ve çıkış kâr/zarar değildir (IL-04).
export default function MovementList() {
  const { t, lang } = useLanguage()
  const { data: movements = [], isLoading, isError } = useMovements()
  const [filter, setFilter] = useState('all')
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US'
  const shown = movements.filter((m) => filter === 'all' || KINDS[m.kind][0] === filter)
  const days = new Map()
  for (const m of shown) {
    const day = new Date(m.createdAt).toDateString()
    days.set(day, [...(days.get(day) ?? []), m])
  }

  return (
    <Section title={t('wallet.movements')}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-16 w-full" /></div>
      ) : isError ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.loadError')}</p>
      ) : movements.length === 0 ? (
        <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.movementsEmpty')}</p>
      ) : (
        <>
          <div className="px-4 pb-3 sm:max-w-sm">
            <Segment
              label={t('wallet.movements')}
              value={filter}
              onChange={setFilter}
              options={['all', 'deposit', 'fx', 'trade'].map((f) => [f, t(`wallet.filter.${f}`)])}
            />
          </div>
          {shown.length === 0 && <p className="px-4 pb-4 text-ui text-muted-foreground">{t('wallet.filterEmpty')}</p>}
          {[...days].map(([day, rows]) => (
            <div key={day}>
              <h3 className="label tabular border-t border-border bg-secondary px-4 py-2 text-muted-foreground">
                {new Date(day).toLocaleDateString(locale, { day: 'numeric', month: 'long', weekday: 'long' })}
              </h3>
              <ul className="divide-y divide-border border-t border-border">
                {rows.map((m) => {
                  const Icon = KINDS[m.kind][1]
                  return (
                    <li key={m.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-body text-foreground">{t(`wallet.kind.${m.kind}`)}</span>
                        <span className="tabular block text-micro text-muted-foreground">
                          {new Date(m.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        {m.amounts.map((a) => (
                          <span key={a.currency} className="tabular block text-body font-semibold text-foreground">
                            {a.amount > 0 ? '+' : '−'}{formatMoney(Math.abs(a.amount), a.currency)}
                          </span>
                        ))}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </>
      )}
    </Section>
  )
}
