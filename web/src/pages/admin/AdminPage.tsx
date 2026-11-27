import { useState } from 'react'
import { useAuth } from '../../lib/auth'
import { Can } from '../../components/Can'
import { EmptyState, Loading, PageHeader, Tabs } from '../../components/ui'
import { Productos } from './Productos'
import { Usuarios } from './Usuarios'
import { Permisos } from './Permisos'
import './admin.css'

type TabAdmin = 'productos' | 'usuarios' | 'permisos'

export default function AdminPage() {
  const { cargando, puede } = useAuth()
  const [tab, setTab] = useState<TabAdmin>('productos')

  if (cargando) {
    return (
      <div className="container">
        <Loading />
      </div>
    )
  }

  const puedeProductos = puede('PRODUCTO_VER')
  const puedeUsuarios = puede('USUARIO_LISTAR')
  const puedePermisos = puede('PERMISOS_GESTIONAR')

  if (!puedeProductos && !puedeUsuarios && !puedePermisos) {
    return (
      <div className="container">
        <EmptyState title="Sin acceso" />
      </div>
    )
  }

  const tabs: { value: TabAdmin; label: string }[] = [
    ...(puedeProductos ? [{ value: 'productos' as const, label: 'Productos' }] : []),
    ...(puedeUsuarios ? [{ value: 'usuarios' as const, label: 'Usuarios' }] : []),
    ...(puedePermisos ? [{ value: 'permisos' as const, label: 'Permisos' }] : []),
  ]

  const tabActiva: TabAdmin = tabs.some((t) => t.value === tab) ? tab : tabs[0].value

  return (
    <div className="container">
      <PageHeader title="Administración" />
      <Tabs tabs={tabs} value={tabActiva} onChange={setTab} />

      {tabActiva === 'productos' && (
        <Can permiso="PRODUCTO_VER">
          <Productos />
        </Can>
      )}
      {tabActiva === 'usuarios' && (
        <Can permiso="USUARIO_LISTAR">
          <Usuarios />
        </Can>
      )}
      {tabActiva === 'permisos' && (
        <Can permiso="PERMISOS_GESTIONAR">
          <Permisos />
        </Can>
      )}
    </div>
  )
}
