import { useEffect } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { TECH } from '../lib/stack'
import { TechBrief, TechPlace } from '../components/landing/TechBrief'

/*
  Teknoloji sayfası (/landing/tech/:slug) — mobilde landing'deki ızgaradan açılır.
  İçerik masaüstündeki sağ panelle aynı: neden tercih edildi · nasıl uygulandı · ne kazandırdı (lib/techBrief.js).
*/

// Kart ızgaradan buraya büyür (View Transition, aynı ad)
function TechHeader({ tech }) {
  return (
    <header className="mb-6 rounded-xl border border-border bg-card p-5 shadow-card" style={{ viewTransitionName: `tech-${tech.slug}` }}>
      <span className="text-foreground [&>svg]:h-8 [&>svg]:w-8">{tech.icon}</span>
      <h1 className="mt-3 text-head font-bold text-foreground">{tech.name}</h1>
      <span className="label text-muted-foreground">{tech.role}</span>
    </header>
  )
}

export default function LandingTech() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const i = TECH.findIndex((t) => t.slug === slug)
  // Önceki/Sonraki sayfayı değiştirince en üstten başla
  useEffect(() => { window.scrollTo(0, 0) }, [slug])
  if (i < 0) return <Navigate to="/landing" replace />

  const tech = TECH[i]
  const prev = TECH[(i + TECH.length - 1) % TECH.length]
  const next = TECH[(i + 1) % TECH.length]
  // Geri: landing'den gelindiyse tarayıcı geçmişi (kaydırma yeri korunur), doğrudan açıldıysa teknoloji bölümü
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/landing#teknoloji'))

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="sticky top-0 z-10 flex items-center gap-1 border-b border-border bg-card px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <button type="button" onClick={back} aria-label="Landing'e dön" className="press grid h-11 w-11 place-items-center rounded-lg text-foreground hover:bg-secondary">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="text-ui text-muted-foreground">Teknolojiler · {i + 1} / {TECH.length}</span>
      </div>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-6 pt-4">
        <TechHeader tech={tech} />
        <div className="rounded-xl border border-border bg-card p-5 shadow-card">
          <TechPlace slug={tech.slug} />
          <div className="mt-6">
            <TechBrief slug={tech.slug} />
          </div>
        </div>
      </main>

      <nav className="sticky bottom-0 grid grid-cols-2 gap-2 border-t border-border bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <Link to={`/landing/tech/${prev.slug}`} replace className="press flex h-11 items-center justify-center truncate rounded-[10px] border border-border bg-card px-3 text-ui text-foreground hover:bg-secondary">
          ‹ {prev.name}
        </Link>
        <Link to={`/landing/tech/${next.slug}`} replace className="press flex h-11 items-center justify-center truncate rounded-[10px] border border-border bg-card px-3 text-ui text-foreground hover:bg-secondary">
          {next.name} ›
        </Link>
      </nav>
    </div>
  )
}
