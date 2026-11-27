import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Variante } from './types'

export interface CartItem {
  variante: Variante
  cantidad: number
}

interface CartContextType {
  items: CartItem[]
  agregar: (variante: Variante, cantidad?: number) => void
  quitar: (codigoVariante: string) => void
  cambiarCantidad: (codigoVariante: string, n: number) => void
  vaciar: () => void
  total: number
}

const CartContext = createContext<CartContextType | null>(null)
const CART_STORAGE_KEY = 'vicky_cart'

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY)
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
    } catch {
      // noop
    }
  }, [items])

  const agregar = (variante: Variante, cantidad = 1) => {
    if (!variante.estado || variante.stock <= 0) return
    setItems((prev) => {
      const index = prev.findIndex((i) => i.variante.codigoVariante === variante.codigoVariante)
      if (index > -1) {
        const item = prev[index]
        const nuevaCantidad = Math.min(item.cantidad + cantidad, variante.stock)
        const updated = [...prev]
        updated[index] = { ...item, variante, cantidad: nuevaCantidad }
        return updated
      } else {
        const nuevaCantidad = Math.min(Math.max(1, cantidad), variante.stock)
        return [...prev, { variante, cantidad: nuevaCantidad }]
      }
    })
  }

  const quitar = (codigoVariante: string) => {
    setItems((prev) => prev.filter((i) => i.variante.codigoVariante !== codigoVariante))
  }

  const cambiarCantidad = (codigoVariante: string, n: number) => {
    setItems((prev) => {
      if (n <= 0) {
        return prev.filter((i) => i.variante.codigoVariante !== codigoVariante)
      }
      return prev.map((item) => {
        if (item.variante.codigoVariante === codigoVariante) {
          const clamped = Math.min(n, item.variante.stock)
          return { ...item, cantidad: clamped }
        }
        return item
      })
    })
  }

  const vaciar = () => setItems([])

  const total = items.reduce((sum, item) => sum + item.cantidad * item.variante.precio, 0)

  return (
    <CartContext.Provider value={{ items, agregar, quitar, cambiarCantidad, vaciar, total }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart debe ser usado dentro de un CartProvider')
  return ctx
}
