import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'
import type { Me, Permiso } from './types'

interface AuthCtx {
  me: Me | null
  cargando: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  puede: (permiso: Permiso) => boolean
  recargarMe: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [cargando, setCargando] = useState(!!getToken())

  const cargarMe = useCallback(async () => {
    try { setMe(await api<Me>('/cuenta/me')) }
    catch { setToken(null); setMe(null) }
    finally { setCargando(false) }
  }, [])

  useEffect(() => { if (getToken()) cargarMe() }, [cargarMe])

  const login = async (email: string, password: string) => {
    const r = await api<{ token: string; refreshToken: string }>('/auth/signIn', { method: 'POST', body: JSON.stringify({ email, password }) })
    setToken(r.token, r.refreshToken)
    await cargarMe()
  }
  const logout = () => { setToken(null); setMe(null) }
  const puede = (p: Permiso) => !!me?.permisos.includes(p)

  return <Ctx.Provider value={{ me, cargando, login, logout, puede, recargarMe: cargarMe }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth fuera de AuthProvider')
  return c
}
