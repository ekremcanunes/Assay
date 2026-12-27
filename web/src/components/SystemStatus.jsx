import { useLanguage } from '@/contexts/LanguageContext'
import { useSystemStatus } from '@/hooks/queries'
import { Section } from '@/components/Section'
import { num } from '@/lib/format'

function Row({ label, children }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 text-ui">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular text-right font-semibold text-foreground">{children}</dd>
    </div>
  )
}

// Ayarlar · Sistem: /api/system/status (ortam, bölge, veritabanı) ve tarayıcının ölçtüğü API süresi.
export default function SystemStatus() {
  const { t } = useLanguage()
  const { data: sys, isError } = useSystemStatus()
  const down = <span className="text-destructive">{t('status.dbDown')}</span>
  const ms = (v) => `${num(v, 0)} ms`

  return (
    <Section title={t('settings.system')} bodyClassName="px-4 pb-2">
      <dl className="divide-y divide-border border-t border-border">
        <Row label="API">{isError ? down : sys ? ms(sys.apiMs) : '—'}</Row>
        {sys && (
          <>
            <Row label={sys.databaseProvider}>{sys.databaseOk ? ms(sys.databaseMs) : down}</Row>
            <Row label={t('status.env')}>{sys.environment}</Row>
            {sys.region && <Row label={t('status.region')}>{sys.region}</Row>}
            <Row label={t('status.version')}>{sys.version}</Row>
          </>
        )}
      </dl>
    </Section>
  )
}
