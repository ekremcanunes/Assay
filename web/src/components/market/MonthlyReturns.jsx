import { useMemo } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useMonthlyCloses } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { Skeleton } from '@/components/ui/skeleton'
import { monthlyReturns } from '@/lib/monthly'
import { cn } from '@/lib/utils'
import { heatFill } from './heatFill'
import { num } from './marketFormat'

const HEAT_MAX_MONTH = 15 // aylık değişim günlükten büyüktür; renk %15'te doyar
// ±0,05 altı yuvarlanınca sıfırdır; işaretsiz yazılır ("-0,0" olmasın)
const short = (v) => (v == null ? '' : Math.abs(v) < 0.05 ? num(0, 1) : `${v > 0 ? '+' : ''}${num(v, 1)}`)

// Yıl × ay getiri tablosu (son 10 yıl). Renk şiddeti, sayı değeri verir. Dar ekranda tablo yatay kayar, yıl sabit kalır:
// sabit hücre opak zemin alır, çünkü koyu temada kart yarı saydamdır (TM-07).
export default function MonthlyReturns({ market, symbol, assetType, label }) {
  const { t, lang } = useLanguage()
  const { data, isLoading } = useMonthlyCloses(market, symbol, assetType)
  const { years, average, ups } = useMemo(() => monthlyReturns(data?.months ?? []), [data])
  const names = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { month: 'short' })
    return Array.from({ length: 12 }, (_, m) => fmt.format(new Date(2024, m, 1)))
  }, [lang])

  const cell = 'tabular h-9 min-w-12 rounded-sm text-center text-micro font-medium text-foreground'
  const head = 'sticky left-0 z-10 bg-popover pr-3 text-left text-ui font-semibold text-foreground'

  return (
    <Section title={t('monthly.title')} meta={label}>
      {isLoading ? (
        <div className="p-4"><Skeleton className="h-64 w-full" /></div>
      ) : years.length === 0 ? (
        <p className="px-4 pb-6 pt-2 text-ui text-muted-foreground">{t('chart.noData')}</p>
      ) : (
        <div className="px-4 pb-4">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0.5">
              <thead>
                <tr className="label text-muted-foreground">
                  <th scope="col" className="sticky left-0 z-10 bg-popover text-left"><span className="sr-only">{t('monthly.year')}</span></th>
                  {names.map((n) => <th key={n} scope="col" className="pb-1 text-center font-semibold">{n}</th>)}
                  <th scope="col" className="pb-1 pl-3 text-right font-semibold">{t('monthly.year')}</th>
                </tr>
              </thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.year}>
                    <th scope="row" className={cn(head, 'tabular')}>{y.year}</th>
                    {y.cells.map((v, m) => (
                      <td key={m} className={cell} style={v == null ? undefined : { background: heatFill(v, HEAT_MAX_MONTH) }}>{short(v)}</td>
                    ))}
                    <td className={cn('tabular whitespace-nowrap pl-3 text-right text-ui font-bold', y.total == null ? 'text-muted-foreground' : y.total >= 0 ? 'text-up' : 'text-down')}>
                      {y.total == null ? '—' : short(y.total)}
                    </td>
                  </tr>
                ))}
                <tr>
                  <th scope="row" className={head}>{t('monthly.average')}</th>
                  {average.map((v, m) => (
                    <td key={m} className={cn(cell, 'font-bold')} style={v == null ? undefined : { background: heatFill(v, HEAT_MAX_MONTH) }}>{short(v)}</td>
                  ))}
                  <td />
                </tr>
                <tr>
                  <th scope="row" className={cn(head, 'whitespace-nowrap')}>{t('monthly.ups')}</th>
                  {ups.map((u, m) => <td key={m} className={cell}>{u.of ? `${u.up}/${u.of}` : ''}</td>)}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-micro text-muted-foreground">{t('monthly.note')}</p>
        </div>
      )}
    </Section>
  )
}
