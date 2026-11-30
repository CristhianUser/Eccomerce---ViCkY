// Cliente único para la API. Lanza ApiError con el "mensaje" que devuelve el backend.
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

// Vacío en local (proxy de Vite); en Vercel = URL del backend en Railway
const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

const TOKEN_KEY = 'vicky_token'
const REFRESH_KEY = 'vicky_refresh'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
// null borra la sesión completa (token y refresh)
export const setToken = (t: string | null, refresh?: string) => {
  if (!t) { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(REFRESH_KEY); return }
  localStorage.setItem(TOKEN_KEY, t)
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
}

// Una sola renovación a la vez: si varias llamadas reciben 401 juntas, todas esperan la misma
let renovando: Promise<boolean> | null = null
function renovarSesion(): Promise<boolean> {
  const refreshToken = localStorage.getItem(REFRESH_KEY)
  if (!refreshToken) return Promise.resolve(false)
  renovando ??= fetch(`${API_URL}/api/v1/auth/refresh`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }),
  })
    .then(async res => {
      if (!res.ok) return false
      const d = await res.json() as { token: string; refreshToken: string }
      setToken(d.token, d.refreshToken)
      return true
    })
    .catch(() => false)
    .finally(() => { renovando = null })
  return renovando
}

export async function api<T>(path: string, options: RequestInit = {}, reintentar = true): Promise<T> {
  const headers = new Headers(options.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  // FormData (fotos) define su propio Content-Type
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')

  const res = await fetch(`${API_URL}/api/v1${path}`, { ...options, headers })
  const text = await res.text()
  const data = text ? safeJson(text) : null
  if (!res.ok) {
    if (res.status === 401 && token && reintentar && !path.startsWith('/auth/') && await renovarSesion()) {
      return api<T>(path, options, false) // token vencido: se renovó, se repite la llamada una vez
    }
    if (res.status === 401) setToken(null)
    const msg = (data && typeof data === 'object' && 'mensaje' in data) ? String(data.mensaje)
      : res.status === 403 ? 'No tienes permiso para esta acción' : `Error ${res.status}`
    throw new ApiError(res.status, msg)
  }
  return data as T
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text) } catch { return text }
}
