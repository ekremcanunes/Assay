import { cn } from '@/lib/utils'

const RAYS = Array.from({ length: 12 }, (_, i) => i * 30)

// Emrin sonucu tek işarette. wait: sembolün harfleri dönen halkanın ortasında. done: halka kapanır, daire dolar, tik çizilir.
// fail: halka durur, çarpı çizilir. Hareketler index.css'te (.seal-*); hareket azaltma açıksa son hâl doğrudan görünür.
export default function OrderSeal({ phase, symbol, ref }) {
  return (
    <svg ref={ref} viewBox="0 0 120 120" className={cn('seal h-32 w-32 overflow-visible', phase === 'fail' && 'otp-shake')} data-phase={phase} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="60" cy="60" r="40" strokeWidth="4" className="stroke-secondary" />
      {phase === 'done' && (
        <>
          <circle cx="60" cy="60" r="40" strokeWidth="2" className="seal-ripple stroke-primary" />
          <circle cx="60" cy="60" r="40" strokeWidth="2" className="seal-ripple seal-ripple-late stroke-primary" />
          {RAYS.map((angle) => (
            <line key={angle} x1="60" y1="10" x2="60" y2="0" pathLength="1" strokeWidth="3" transform={`rotate(${angle} 60 60)`} className="seal-ray stroke-primary" />
          ))}
          <circle cx="60" cy="60" r="40" className="seal-fill fill-primary" />
        </>
      )}
      <circle cx="60" cy="60" r="40" pathLength="100" strokeWidth="4" className={cn('seal-ring', phase === 'fail' ? 'stroke-warn' : 'stroke-primary')} />
      {phase !== 'fail' && (
        <text x="60" y="60" textAnchor="middle" dominantBaseline="central" className="seal-text fill-foreground text-figure font-bold">{symbol.slice(0, 2)}</text>
      )}
      {phase === 'done' && <path d="M43 61.5 55 73.5 78 48.5" pathLength="1" strokeWidth="6" className="seal-mark stroke-primary-foreground" />}
      {phase === 'fail' && <path d="M49 49 71 71 M71 49 49 71" pathLength="1" strokeWidth="5" className="seal-mark stroke-warn" />}
    </svg>
  )
}
