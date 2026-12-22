// Bölünme satırı (AssetSplit) yalnız eklenen adedi ve oranı taşır; önceki ve sonraki adet buradan bulunur.
// Örnek: 100 adet eklendi, oran 2 → 100 → 200
export function splitQuantities(tx) {
  const before = tx.quantity / (tx.splitFactor - 1)
  return { before, after: before + tx.quantity }
}
