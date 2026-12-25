// Emir tutarları tarayıcıda hesaplanır: her tuşta istek gitmez. Sunucudaki TradingRules ile aynı yuvarlama;
// oranlar büyük adetli tek ön izlemeden bulunur. Emir verilince kesin hesabı sunucu yapar.
export const MAX_QUANTITY = 1_000_000

// 1e-6: ondalık sayıların ikili gösterim hatası kuruşu kaydırmasın
const round2 = (v) => Math.round(v * 100 + 1e-6) / 100
const ceil2 = (v) => Math.ceil(v * 100 - 1e-6) / 100

// preview: MAX_QUANTITY adet için sunucu cevabı
export function orderEstimator({ price, commission, reservedAmount }) {
  const rate = commission / (price * MAX_QUANTITY)
  const worstPrice = reservedAmount / (1 + rate) / MAX_QUANTITY

  const estimate = (count) => {
    const gross = round2(price * count)
    const worst = ceil2(worstPrice * count)
    return { gross, commission: round2(gross * rate), reserved: round2(worst + round2(worst * rate)) }
  }
  const affordable = (money) => {
    let n = Math.min(MAX_QUANTITY, Math.floor(money / (worstPrice * (1 + rate))) + 1)
    while (n > 0 && estimate(n).reserved > money) n--
    return n
  }
  // Bir adet için cüzdandan çıkan (alış) ya da cüzdana giren (satış) para, komisyon dahil
  const unit = (buying) => price * (buying ? 1 + rate : 1 - rate)
  return { estimate, affordable, unit }
}
