import { useEffect, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useWorldIndices } from '@/hooks/queries'
import { AreaSpark } from '@/components/AreaSpark'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { sessionOf } from '@/lib/marketSession'
import { daySpans, minuteOfDay } from '@/lib/worldSession'
import { cn } from '@/lib/utils'
import { num, pct } from './marketFormat'

// Yahoo sembolü → endeks adı ve şehir anahtarı
const INFO = {
  '^GSPC': ['S&P 500', 'newyork'],
  '^IXIC': ['Nasdaq', 'newyork'],
  '^FTSE': ['FTSE 100', 'london'],
  '^GDAXI': ['DAX', 'frankfurt'],
  '^N225': ['Nikkei 225', 'tokyo'],
  '^HSI': ['Hang Seng', 'hongkong'],
}
const HOURS = [0, 6, 12, 18, 24]
const pos = (minute) => `${(minute / 1440) * 100}%`

// Piyasa · Dünya: endeksler ve seansların Türkiye saatiyle 24 saatlik şeridi. BIST satırı piyasa özetinden gelir.
export default function WorldPanel({ bist100 }) {
  const { t } = useLanguage()
  const { data = [], isLoading } = useWorldIndices()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  if (isLoading) return <Skeleton className="h-96 w-full" />
  const items = data.filter((q) => INFO[q.symbol]).map((q) => ({ ...q, name: INFO[q.symbol][0], city: t(`world.${INFO[q.symbol][1]}`), open: sessionOf(q, now).open }))
  if (items.length === 0) return <p className="text-ui text-muted-foreground">{t('chart.noData')}</p>

  // Aynı şehrin iki endeksi tek satır
  const sessions = [
    ...(bist100?.sessionStart ? [{ ...bist100, city: t('world.istanbul'), open: sessionOf(bist100, now).open }] : []),
    ...items.filter((q, i) => items.findIndex((x) => x.city === q.city) === i),
  ].filter((q) => q.sessionStart && q.sessionEnd)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        {items.map((q) => {
          const up = (q.changePercent ?? 0) >= 0
          return (
            <section key={q.symbol} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card">
              <div className="flex items-start justify-between gap-2 px-3.5 pt-3.5">
                <h2 className="min-w-0 text-ui font-semibold text-foreground">{q.name}</h2>
                <span className={cn('tabular shrink-0 rounded-sm px-1.5 py-0.5 text-micro font-semibold', q.changePercent == null ? 'chip-neutral' : up ? 'chip-up' : 'chip-down')}>{pct(q.changePercent)}</span>
              </div>
              <div className="tabular px-3.5 pt-1 text-figure font-bold text-foreground">{num(q.price)}</div>
              <div className="px-3.5 text-micro text-muted-foreground">{q.city} · {t(q.open ? 'world.open' : 'world.closed')}</div>
              <AreaSpark values={q.spark ?? []} color="hsl(var(--cat-index))" className="mt-2 h-10 w-full" />
            </section>
          )
        })}
      </div>

      <Section title={t('world.hours')} meta={t('world.hoursMeta')} bodyClassName="px-4 pb-4">
        <ul className="space-y-1">
          {sessions.map((s) => (
            <li key={s.city} className="flex min-h-9 items-center gap-3">
              <span className="w-20 shrink-0 text-ui font-medium text-foreground md:w-28">{s.city}</span>
              <span className="relative h-5 min-w-0 flex-1 overflow-hidden rounded-sm bg-secondary">
                {daySpans(s.sessionStart, s.sessionEnd).map(([a, b]) => (
                  <span key={a} className={cn('absolute inset-y-0 rounded-sm', s.open ? 'bg-muted-foreground' : 'bg-input')} style={{ left: pos(a), width: pos(b - a) }} />
                ))}
                <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: pos(minuteOfDay(now)) }} aria-hidden="true" />
              </span>
              <span className={cn('w-14 shrink-0 text-right text-micro font-semibold', s.open ? 'text-foreground' : 'text-muted-foreground')}>{t(s.open ? 'world.open' : 'world.closed')}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex gap-3 text-micro text-muted-foreground" aria-hidden="true">
          <span className="w-20 shrink-0 md:w-28" />
          <span className="tabular flex min-w-0 flex-1 justify-between">{HOURS.map((h) => <span key={h} className={cn(h % 12 !== 0 && 'hidden md:inline')}>{String(h).padStart(2, '0')}:00</span>)}</span>
          <span className="w-14 shrink-0" />
        </div>
        <p className="mt-3 text-micro text-muted-foreground">{t('world.note')}</p>
      </Section>
    </div>
  )
}
