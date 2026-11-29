import { useState } from 'react'
import { useAuth } from '../../lib/auth'
import { Can } from '../../components/Can'
import { EmptyState, Loading, PageHeader, Tabs } from '../../components/ui'
import { Productos } from './Productos'
import { Usuarios } from './Usuarios'
import { Permisos } from './Permisos'
import { Pedidos } from './Pedidos'
import { Sedes } from './Sedes'
import './admin.css'

type TabAdmin = 'pedidos' | 'productos' | 'sedes' | 'usuarios' | 'permisos'

export default function AdminPage() {
  const { cargando, puede } = useAuth()
  const [tab, setTab] = useState<TabAdmin>('pedidos')

  if (cargando) {
    return (
      <div>
        <Loading />
      </div>
    )
  }

  const puedePedidos = puede('PEDIDO_VER_TODOS')
  const puedeProductos = puede('PRODUCTO_VER')
  const puedeSedes = puede('SEDE_GESTIONAR')
  const puedeUsuarios = puede('USUARIO_LISTAR')
  const puedePermisos = puede('PERMISOS_GESTIONAR')

  if (!puedePedidos && !puedeProductos && !puedeSedes && !puedeUsuarios && !puedePermisos) {
    return (
      <div>
        <EmptyState title="Sin acceso" />
      </div>
    )
  }

  const tabs: { value: TabAdmin; label: string }[] = [
    ...(puedePedidos ? [{ value: 'pedidos' as const, label: 'Pedidos' }] : []),
    ...(puedeProductos ? [{ value: 'productos' as const, label: 'Productos' }] : []),
    ...(puedeSedes ? [{ value: 'sedes' as const, label: 'Sedes' }] : []),
    ...(puedeUsuarios ? [{ value: 'usuarios' as const, label: 'Usuarios' }] : []),
    ...(puedePermisos ? [{ value: 'permisos' as const, label: 'Permisos' }] : []),
  ]

  const tabActiva: TabAdmin = tabs.some((t) => t.value === tab) ? tab : tabs[0].value

  return (
    <div className="admin-container">
      <PageHeader title="Administración" />
      <div className="admin-layout">
        <aside className="admin-sidebar">
          <Tabs vertical tabs={tabs} value={tabActiva} onChange={setTab} />
        </aside>
        <main className="admin-content">

          {tabActiva === 'pedidos' && (
            <Can permiso="PEDIDO_VER_TODOS">
              <Pedidos />
            </Can>
          )}
          {tabActiva === 'productos' && (
            <Can permiso="PRODUCTO_VER">
              <Productos />
            </Can>
          )}
          {tabActiva === 'sedes' && (
            <Can permiso="SEDE_GESTIONAR">
              <Sedes />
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
        </main>
      </div>
    </div>
  )
}
