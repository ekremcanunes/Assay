import { useLanguage } from '@/contexts/LanguageContext'

// "25 Ara 14:05" biçimi, seçili dilde
export function useDateTime() {
  const { lang } = useLanguage()
  return (iso) => new Date(iso).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
