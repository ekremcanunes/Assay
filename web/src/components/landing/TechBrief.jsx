import { Lightbulb, Sparkles, Wrench } from 'lucide-react'
import { TECH_BRIEF } from '../../lib/techBrief'
import { cn } from '../../lib/utils'

// Teknolojinin sistemdeki yeri: iki zincirden biri, kendi düğümü vurgulu.
const CHAINS = {
  request: { label: 'İstek yolunda', nodes: ['Tarayıcı', 'nginx', 'Kratos', 'Servis', 'Redis', 'PostgreSQL'] },
  delivery: { label: 'Teslimat yolunda', nodes: ['Kod', 'Build', 'CI', 'Image', 'Bulut'] },
}
const PLACE = {
  react: ['request', 'Tarayıcı'], 'tanstack-query': ['request', 'Tarayıcı'], 'auth-visual': ['request', 'Tarayıcı'],
  nginx: ['request', 'nginx'], kratos: ['request', 'Kratos'], dotnet: ['request', 'Servis'],
  redis: ['request', 'Redis'], postgresql: ['request', 'PostgreSQL'],
  vite: ['delivery', 'Build'], tailwind: ['delivery', 'Build'], 'github-actions': ['delivery', 'CI'],
  docker: ['delivery', 'Image'], aws: ['delivery', 'Bulut'],
}

export function TechPlace({ slug }) {
  const place = PLACE[slug]
  if (!place) return null
  const [chainKey, active] = place
  const chain = CHAINS[chainKey]
  return (
    <figure className="rounded-lg bg-background p-4">
      <figcaption className="label mb-3 text-muted-foreground">{chain.label}</figcaption>
      <div className="relative flex items-center">
        {/* Zincir çizgisi ve üzerinde akan nokta (dekor; hareketi azalt'ta gizli). Dar ekranda düğümler
            alt satıra kayar; çizgi o zaman anlamsızlaştığı için yalnız sm+ çizilir. */}
        <div className="absolute inset-x-4 top-1/2 hidden h-px bg-input sm:block" aria-hidden="true">
          <span className="travel absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground" />
        </div>
        <ol className="relative flex w-full flex-wrap gap-1.5 sm:flex-nowrap sm:justify-between sm:gap-1">
          {chain.nodes.map((n) => {
            const on = n === active
            return (
              <li
                key={n}
                aria-current={on ? 'step' : undefined}
                className={cn(
                  'rounded-full border px-1.5 py-1 text-micro font-semibold sm:px-2.5',
                  on ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground'
                )}
              >
                {n}
              </li>
            )
          })}
        </ol>
      </div>
    </figure>
  )
}

const PARTS = [
  ['why', Lightbulb, 'Neden tercih edildi'],
  ['how', Wrench, 'Nasıl uygulandı'],
  ['gain', Sparkles, 'Ne kazandırdı'],
]

// Bir teknolojinin kodsuz kısa anlatımı (lib/techBrief.js). Landing sağ paneli ve mobil teknoloji sayfası kullanır.
export function TechBrief({ slug }) {
  const brief = TECH_BRIEF[slug]
  if (!brief) return null
  return (
    <ul className="divide-y divide-border">
      {PARTS.map(([key, Icon, label]) => (
        <li key={key} className="flex gap-4 py-5 first:pt-0 last:pb-0">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h4 className="text-body font-semibold text-foreground">{label}</h4>
            <p className="mt-1 max-w-[60ch] text-ui text-muted-foreground">{brief[key]}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
