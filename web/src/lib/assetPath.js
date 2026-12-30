// Varlık sayfası adresi: /market/BIST/THYAO, /market/US/AAPL. Kimlik (market, symbol) — sembol tek başına yetmez.
export const assetPath = (market, symbol) => `/market/${encodeURIComponent(market)}/${encodeURIComponent(symbol)}`
// Portföy'ün emir formu, hisse seçili. Portföy'de yalnız BIST hissesi alınır.
export const tradePath = (symbol) => `/portfolio?symbol=${encodeURIComponent(symbol)}`
