import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]'

/*
  Ortak modal. Mobilde alttan açılan sheet (20px üst köşe + tutamak), md+ ortada pencere.
  Açılınca odak pencereye geçer ve Tab ile dışarı çıkmaz, arka sayfa kaymaz; kapanınca odak açan düğmeye döner (MB-08).
  Props: open, onClose, title, subtitle, children, actions. label: başlıksız pencerenin ekran okuyucudaki adı.
  veil: düz perde yerine çizilecek katman (emir penceresinin bulanık arka planı).
*/
export function Modal({ open, ...props }) {
  return open ? <ModalPanel {...props} /> : null
}

function ModalPanel({ onClose, title, subtitle, children, actions, label, veil, maxWidth = 'max-w-md' }) {
  const panelRef = useRef(null)
  const titleId = useId()
  // İlk çizimde okunur: autoFocus alanı odağı aldıktan sonra açan düğme bilinemez
  const [opener] = useState(() => document.activeElement)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const panel = panelRef.current
    if (!panel.contains(document.activeElement)) panel.focus()
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = overflow
      opener?.focus?.()
    }
  }, [opener])

  const keepFocus = (e) => {
    if (e.key !== 'Tab') return
    const items = [...panelRef.current.querySelectorAll(FOCUSABLE)]
    const first = items[0]
    const last = items.at(-1)
    const at = document.activeElement
    if (!first) e.preventDefault()
    else if (e.shiftKey && (at === first || at === panelRef.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
  }

  // Sayfa köküne çizilir (portal): atası transform taşısa bile ekrana göre konumlanır
  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4 ${veil ? '' : 'bg-veil'}`}
      onClick={onClose}
    >
      {veil}
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : label}
        className={`modal-in relative max-h-[92dvh] w-full ${maxWidth} overflow-y-auto overscroll-contain rounded-t-sheet border border-border bg-popover p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-sheet outline-none md:rounded-2xl md:pb-6 md:shadow-float`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={keepFocus}
      >
        <div className="mx-auto -mt-3 mb-4 h-1 w-9 rounded-full bg-input md:hidden" aria-hidden="true" />
        {title && (
          <div className="mb-5">
            <h2 id={titleId} className="text-figure font-semibold text-foreground">{title}</h2>
            {subtitle && <div className="mt-1 label text-muted-foreground">{subtitle}</div>}
          </div>
        )}
        {children}
        {actions && <div className="mt-6 flex gap-3">{actions}</div>}
      </div>
    </div>,
    document.body
  )
}
