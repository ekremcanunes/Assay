import { createContext, useContext, useEffect } from 'react'

// "Sor" panelinin durumu: { open, toggle, close, symbol, setSymbol }. Layout sağlar; Layout dışındaki sayfada null.
// symbol: ekranda seçili hisse; soruyla birlikte gider.
export const AskContext = createContext(null)

export const useAskPanel = () => useContext(AskContext)

// Sayfa, seçili hissesini panele bildirir; sayfadan çıkınca silinir.
export function useAskSymbol(symbol) {
  const setSymbol = useAskPanel()?.setSymbol
  useEffect(() => {
    setSymbol?.(symbol ?? null)
    return () => setSymbol?.(null)
  }, [symbol, setSymbol])
}
