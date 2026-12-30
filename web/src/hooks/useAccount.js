import { useFunding, usePositions, useWallet } from '@/hooks/queries'

const sumOf = (rows, valueOf) => {
  const values = rows?.map(valueOf)
  return !values || values.some((v) => v == null) ? null : values.reduce((a, b) => a + b, 0)
}

// Sanal hesabın özeti: Portföy ve Genel bakış aynı sayıları buradan alır.
// Yalnız TL sayılır; cüzdandaki dolar dahil değildir. Bir hissenin fiyatı yoksa ona bağlı toplam null olur.
export function useAccount() {
  const { data: wallet, isLoading } = useWallet()
  const positions = usePositions()
  const { data: funding } = useFunding()
  const lira = wallet?.find((b) => b.currency === 'TRY')
  const cash = wallet ? lira?.available ?? 0 : null
  const held = wallet ? lira?.held ?? 0 : null
  const stocks = sumOf(positions.data, (p) => (p.price == null ? null : p.price * p.quantity))
  const total = cash != null && stocks != null ? cash + held + stocks : null
  // Başlangıç: cüzdana giren net TL. Hesap değeri eksi başlangıç = açık + gerçekleşen kâr/zarar.
  const start = funding?.netIn
  return {
    isLoading: isLoading || positions.isLoading,
    cash,
    held,
    stocks,
    total,
    start,
    gain: total != null && start > 0 ? total - start : null,
    dayChange: sumOf(positions.data, (p) => (p.price == null || p.previousClose == null ? null : (p.price - p.previousClose) * p.quantity)),
    openProfit: sumOf(positions.data, (p) => (p.price == null ? null : (p.price - p.averageCost) * p.quantity)),
  }
}
