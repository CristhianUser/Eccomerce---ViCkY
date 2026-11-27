// Cliente único para la API. Lanza ApiError con el "mensaje" que devuelve el backend.
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

const TOKEN_KEY = 'vicky_token'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  // FormData (fotos) define su propio Content-Type
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')

  const res = await fetch(`/api/v1${path}`, { ...options, headers })
  const text = await res.text()
  const data = text ? safeJson(text) : null
  if (!res.ok) {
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
