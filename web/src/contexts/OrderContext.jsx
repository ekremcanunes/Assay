import { createContext, useContext } from 'react'

// Emir penceresini açar: openOrder(yön, BIST hissesi). Layout sağlar; pencere kullanıcının bulunduğu sayfada açılır.
export const OrderContext = createContext(null)

export const useOpenOrder = () => useContext(OrderContext)
