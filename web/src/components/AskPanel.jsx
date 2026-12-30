import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Loader2, MessageCircle, X } from 'lucide-react'
import { useAskPanel } from '@/contexts/AskContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAsk, useSystemStatus } from '@/hooks/queries'
import { apiErrorMessage } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Pill } from '@/components/ui/pill'
import { useMediaQuery } from '@/hooks/useMediaQuery'

// Ekrana göre örnek sorular; listede olmayan ekranda genel sorular görünür.
const QUESTIONS = {
  '/overview': ['ask.q.accountValue', 'ask.q.todayVsProfit', 'ask.q.gramGold'],
  '/portfolio': ['ask.q.held', 'ask.q.todayVsProfit', 'ask.q.share'],
  '/tracking': ['ask.q.avgCost', 'ask.q.compare', 'ask.q.netWorth'],
  '/market': ['ask.q.indices', 'ask.q.usHours', 'ask.q.week52'],
  '/wallet': ['ask.q.spread', 'ask.q.deposit'],
  '/watchlist': ['ask.q.sinceAdded', 'ask.q.alert'],
  '/simulator': ['ask.q.xirr', 'ask.q.lump'],
}
const GENERAL = ['ask.q.percent', 'ask.q.source']

// Sağdaki "Sor" paneli: bütün ekranlarda ortak, sayfa başlığındaki düğmeyle açılır ve kapanır.
// 2xl+ ekranda içeriğin yanında sütundur, md ile 2xl arasında içeriğin üstünde durur, telefonda alttan açılan penceredir.
// API anahtarı tanımlı değilse (system.ask false) pasiftir ve "Yakında" yazar; örnek cevap gösterilmez (VR-02).
// Sorular yalnız bellekte durur: panel kapanınca kalır, "Temizle" ile ya da sayfa yenilenince silinir. Her soru bağımsızdır.
export default function AskPanel() {
  const { t, lang } = useLanguage()
  const { open, close, symbol } = useAskPanel()
  const { pathname } = useLocation()
  const phone = !useMediaQuery('(min-width: 48rem)')
  const docked = useMediaQuery('(min-width: 96rem)')
  const panelRef = useRef(null)
  const endRef = useRef(null)
  const { data: system } = useSystemStatus()
  const enabled = !!system?.ask
  const request = useAsk()
  const [text, setText] = useState('')
  const [turns, setTurns] = useState([]) // [{ question, answer, error }]; answer ve error yoksa bekliyor

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }) }, [turns])

  const send = (value) => {
    const question = value.trim()
    if (!question || !enabled || request.isPending) return
    setText('')
    setTurns((list) => [...list, { question }])
    const finish = (result) => setTurns((list) => [...list.slice(0, -1), { question, ...result }])
    request.mutate({ question, screen: pathname.split('/')[1], symbol, lang }, {
      onSuccess: (answer) => finish({ answer }),
      onError: (err) => finish({ error: apiErrorMessage(err, t) }),
    })
  }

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

  const soon = system && !enabled && <span className="chip-neutral rounded-sm px-2 py-0.5 text-micro font-semibold">{t('market.soon')}</span>
  const body = (
    <>
      <div className="mt-2 flex items-start justify-between gap-3">
        <p className="text-ui text-muted-foreground">{t('ask.hint')}</p>
        {turns.length > 0 && (
          // Telefonda dokunma alanı 44px; eksi pay satırı uzatmaz. Cevap beklenirken silinmez.
          <button type="button" disabled={request.isPending} onClick={() => setTurns([])} className="-my-3 inline-flex min-h-11 shrink-0 items-center text-ui font-semibold text-primary hover:underline disabled:opacity-50 md:my-0 md:min-h-0">
            {t('ask.clear')}
          </button>
        )}
      </div>

      {enabled ? (
        <div className="scroll-quiet my-4 max-h-[40dvh] min-h-32 flex-1 space-y-4 overflow-y-auto overscroll-contain md:max-h-none" aria-live="polite">
          {turns.length === 0 && <p className="text-ui text-muted-foreground">{t('ask.empty')}</p>}
          {turns.map((turn, i) => <Turn key={i} {...turn} />)}
          <div ref={endRef} />
        </div>
      ) : (
        <div className="my-4 min-h-32 flex-1 rounded-xl border border-dashed border-border" />
      )}

      <div className="flex flex-wrap gap-2">
        {questions.map((k) => <Pill key={k} size="sm" disabled={!enabled || request.isPending} onClick={() => send(t(k))}>{t(k)}</Pill>)}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text) }}>
        <label htmlFor="ask-input" className="sr-only">{t('ask.title')}</label>
        <input
          id="ask-input"
          type="text"
          disabled={!enabled}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          autoComplete="off"
          inputMode="text"
          placeholder={t('ask.placeholder')}
          className="h-12 min-w-0 flex-1 rounded-[10px] border border-field bg-card px-3.5 text-body text-foreground placeholder:text-muted-foreground hover:border-muted-foreground focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:hover:border-field"
        />
        <Button type="submit" className="h-12" disabled={!enabled || request.isPending || !text.trim()}>
          {request.isPending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : t('ask.send')}
          {request.isPending && <span className="sr-only">{t('ask.thinking')}</span>}
        </Button>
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

// Bir soru ve cevabı. answer.kind: answer (metin) | concepts (katalog tanımı) | out_of_scope (sabit ret).
function Turn({ question, answer, error }) {
  const { t } = useLanguage()
  return (
    <div className="tabular space-y-2">
      <p className="ml-auto w-fit max-w-[85%] break-words rounded-xl bg-secondary px-3 py-2 text-ui text-foreground">{question}</p>
      {error ? <p role="alert" className="text-ui text-destructive">{error}</p>
        : !answer ? <p className="text-ui text-muted-foreground">{t('ask.thinking')}</p>
        : answer.kind === 'answer' ? <p className="whitespace-pre-line text-ui text-foreground">{answer.text}</p>
        : answer.kind === 'out_of_scope' ? <p className="text-ui text-foreground">{t('ask.outOfScope')}</p>
        : answer.concepts.map((c) => (
          <div key={c.name} className="space-y-1 text-ui">
            <p className="font-semibold text-foreground">{c.name}</p>
            <p className="text-foreground">{c.plain}</p>
            <p className="text-muted-foreground">{c.technical}</p>
          </div>
        ))}
    </div>
  )
}
