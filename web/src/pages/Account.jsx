import { LogOut } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { Page } from '@/components/Page'
import { Section } from '@/components/Section'
import { Segment } from '@/components/Segment'
import SystemStatus from '@/components/SystemStatus'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { Button } from '@/components/ui/button'

// Ayarlar (/account): hesap, görünüm, dil, sistem bilgisi. Kenar çubuğunun eski alt bloğu buraya taşındı;
// e-posta burada kırpılmadan, satır kırılarak tamamen görünür.
const LANGS = [['tr', 'Türkçe'], ['en', 'English']]

export default function Account() {
  const { logout, session } = useAuth()
  const { t, lang, switchLang } = useLanguage()
  const email = session?.identity?.traits?.email ?? ''
  const initials = (email.slice(0, 2) || '··').toUpperCase()

  return (
    <Page title={t('nav.settings')} meta={t('settings.meta')}>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-4">
          <Section title={t('settings.account')} bodyClassName="px-4 pb-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary text-ui font-bold text-foreground">{initials}</span>
              <div className="min-w-0">
                <div className="text-body font-semibold text-foreground">{email.split('@')[0] || '—'}</div>
                <div className="break-all text-ui text-muted-foreground">{email}</div>
              </div>
            </div>
            <Button type="button" variant="outline" className="mt-4 h-11 md:h-9" onClick={logout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t('nav.logout')}
            </Button>
          </Section>
          <Section title={t('settings.appearance')} bodyClassName="px-4 pb-4">
            <ThemeSwitch />
          </Section>
          <Section title={t('settings.language')} bodyClassName="px-4 pb-4">
            <Segment label={t('settings.language')} options={LANGS} value={lang} onChange={switchLang} />
          </Section>
        </div>
        <SystemStatus />
      </div>
    </Page>
  )
}
