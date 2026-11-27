import type { ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import type { Permiso } from '../lib/types'

// Muestra children solo si el usuario tiene el permiso. Uso: <Can permiso="STOCK_ACTUALIZAR"><button/></Can>
export function Can({ permiso, children, fallback = null }: { permiso: Permiso; children: ReactNode; fallback?: ReactNode }) {
  return <>{useAuth().puede(permiso) ? children : fallback}</>
}
