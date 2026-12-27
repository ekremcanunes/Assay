import { catOf } from '@/lib/assetColors'
import { cn } from '@/lib/utils'

const SIZES = { sm: 'h-8 w-8 text-micro', md: 'h-10 w-10 text-ui' }

// Sembol kutusu (DESIGN.md BL-33): ilk iki harf, varlık türünün renginde. sm: tablo. md: liste ve başlık.
export function SymbolBadge({ symbol, assetType = 'Stock', size = 'md', className }) {
  const cat = catOf(assetType)
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-lg font-bold', SIZES[size], cat.tint, cat.text, className)} aria-hidden="true">
      {(assetType === 'Gold' ? 'AU' : symbol).slice(0, 2)}
    </span>
  )
}
