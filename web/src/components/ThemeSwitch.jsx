import { Sun, Moon } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useTheme } from '@/contexts/ThemeContext'
import { Segment } from '@/components/Segment'

// Tema seçici. Tercih localStorage'da (ThemeContext).
// iconOnly: dar yerler (landing üst menüsü, giriş/kayıt) — etiket yalnız aria-label/title'da.
export function ThemeSwitch({ iconOnly = false, className }) {
  const { t } = useLanguage()
  const { theme, switchTheme } = useTheme()
  return (
    <Segment
      label={t('theme.label')}
      options={[['light', t('theme.light'), Sun], ['dark', t('theme.dark'), Moon]]}
      value={theme}
      onChange={switchTheme}
      iconOnly={iconOnly}
      className={className}
    />
  )
}
