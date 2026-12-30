import { AreaSpark } from '@/components/AreaSpark'
import { DeltaChip } from '@/components/DeltaChip'

// Kategori sayfasının üst alanı — Varlık takibi'ndeki kartın büyüdüğü yer (CategoryCard ile aynı vt adları).
// Ad ve geri oku sayfa başlığındadır; burada tekrar edilmez. Grafik temsilci seridir, etiketi yazılır (VR-05).
export function StoryHero({ vt, label, value, changePct, values, color, seriesLabel }) {
  return (
    <section
      style={{ viewTransitionName: vt }}
      className="relative flex h-52 flex-col overflow-hidden rounded-xl border border-border bg-card p-4 shadow-card"
    >
      <div className="label text-muted-foreground">{label}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="tabular text-title font-bold text-foreground" style={{ viewTransitionName: `${vt}-val` }}>{value}</span>
        <DeltaChip value={changePct} size="md" />
      </div>
      <div className="mt-2 text-micro text-muted-foreground">{seriesLabel}</div>
      <AreaSpark values={values} color={color} className="absolute inset-x-0 bottom-0 h-20 w-full" />
    </section>
  )
}
