import { createContext, useContext } from 'react'

// "Sor" panelinin durumu: { open, toggle, close }. Layout sağlar; Layout dışındaki sayfada null.
export const AskContext = createContext(null)

export const useAsk = () => useContext(AskContext)
