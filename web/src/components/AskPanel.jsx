import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { MessageCircle, X } from 'lucide-react'
import { useAsk } from '@/contexts/AskContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Pill } from '@/components/ui/pill'
import { useMediaQuery } from '@/hooks/useMediaQuery'

// Ekrana göre örnek sorular; listede olmayan ekranda genel sorular görünür.
const QUESTIONS = {
  '/overview': ['ask.q.gain', 'ask.q.largest', 'ask.q.goldPrice'],
  '/market': ['ask.q.indices', 'ask.q.week52', 'ask.q.volatility'],
  '/trading': ['ask.q.held', 'ask.q.todayVsProfit', 'ask.q.share'],
}
const GENERAL = ['ask.q.percent', 'ask.q.source']

// Sağdaki "Sor" paneli: bütün ekranlarda ortak, sayfa başlığındaki düğmeyle açılır ve kapanır.
// 2xl+ ekranda içeriğin yanında sütundur, md ile 2xl arasında içeriğin üstünde durur, telefonda alttan açılan penceredir.
// Servis gelene kadar pasiftir: örnek cevap gösterilmez (VR-02).
export default function AskPanel() {
  const { t } = useLanguage()
  const { open, close } = useAsk()
  const { pathname } = useLocation()
  const phone = !useMediaQuery('(min-width: 48rem)')
  const docked = useMediaQuery('(min-width: 96rem)')
  const panelRef = useRef(null)

  // İçeriğin üstünde açılınca başlıktaki düğmeyi örter: odak panele geçer, kapanınca geri döner
  useEffect(() => {
    if (!open || phone || docked) return
    const opener = document.activeElement
    panelRef.current?.focus()
    return () => opener?.focus?.()
  }, [open, phone, docked])

  useEffect(() => {
    if (!open || phone) return // telefonda Escape'i pencere yönetir
    // Açık bir pencere (role=dialog) varsa Escape onundur
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, phone, close])

  if (!open) return null
  const questions = Object.entries(QUESTIONS).find(([path]) => pathname.startsWith(path))?.[1] ?? GENERAL

  const soon = <span className="chip-neutral rounded-sm px-2 py-0.5 text-micro font-semibold">{t('market.soon')}</span>
  const body = (
    <>
      <p className="mt-2 text-ui text-muted-foreground">{t('ask.hint')}</p>

      {/* Boş sohbet alanı: cevaplar ileride burada akar */}
      <div className="my-4 min-h-32 flex-1 rounded-xl border border-dashed border-border" />

      <div className="flex flex-wrap gap-2">
        {questions.map((k) => <Pill key={k} size="sm" disabled>{t(k)}</Pill>)}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="ask-input" className="sr-only">{t('ask.title')}</label>
        <input
          id="ask-input"
          type="text"
          disabled
          autoComplete="off"
          inputMode="text"
          placeholder={t('ask.placeholder')}
          className="h-12 min-w-0 flex-1 cursor-not-allowed rounded-[10px] border border-field bg-card px-3.5 text-body text-foreground placeholder:text-muted-foreground"
        />
        <button type="submit" disabled className="h-12 cursor-not-allowed rounded-[10px] bg-secondary px-4 text-ui font-semibold text-muted-foreground">
          {t('ask.send')}
        </button>
      </form>
      <p className="mt-3 text-micro text-muted-foreground">{t('ask.note')}</p>
    </>
  )

  if (phone) {
    return (
      <Modal open onClose={close} title={<span className="flex items-center gap-2.5">{t('ask.title')}{soon}</span>}>
        <div id="ask-panel" className="-mt-5 flex flex-col">{body}</div>
      </Modal>
    )
  }

  return (
    <aside
      ref={panelRef}
      tabIndex={-1}
      id="ask-panel"
      aria-label={t('ask.title')}
      className="scroll-quiet fixed inset-y-0 right-0 z-30 flex w-[360px] flex-col overflow-y-auto border-l border-border bg-popover p-4 shadow-float outline-none 2xl:static 2xl:shrink-0 2xl:bg-card 2xl:shadow-none"
    >
      <div className="flex items-center gap-2.5">
        <MessageCircle className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-body font-semibold text-foreground">{t('ask.title')}</h2>
        {soon}
        <Button type="button" variant="ghost" size="icon" className="-mr-2 ml-auto h-9 w-9" onClick={close} aria-label={t('common.close')}>
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      {body}
    </aside>
  )
}
