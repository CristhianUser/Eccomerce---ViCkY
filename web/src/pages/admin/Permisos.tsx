import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { api, ApiError } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type {
  EstadoPermisoUsuario,
  PermisoInfo,
  PermisosUsuario,
  RolAdmin,
  UsuarioAdmin,
  UsuarioAsignado,
} from '../../lib/types'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Loading,
  Tabs,
} from '../../components/ui'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Permisos() {
  const { recargarMe } = useAuth()

  // Navegación entre vistas
  const [tab, setTab] = useState<'rol' | 'usuario'>('rol')

  // Datos globales de catálogo y roles
  const [catalogo, setCatalogo] = useState<PermisoInfo[]>([])
  const [roles, setRoles] = useState<RolAdmin[]>([])
  const [cargandoInicial, setCargandoInicial] = useState(true)

  // Feedback y errores
  const [error, setError] = useState<string | null>(null)

  // Estado de guardado en la matriz por rol
  const [guardandoRolId, setGuardandoRolId] = useState<number | null>(null)

  // Estado de vista Por Usuario
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [cargandoUsuarios, setCargandoUsuarios] = useState(false)
  const [usuariosCargados, setUsuariosCargados] = useState(false)
  const [busquedaUsuario, setBusquedaUsuario] = useState('')

  const [idUsuarioSeleccionado, setIdUsuarioSeleccionado] = useState<number | null>(null)
  const [permisosUsuario, setPermisosUsuario] = useState<PermisosUsuario | null>(null)
  const [cargandoPermisosUsuario, setCargandoPermisosUsuario] = useState(false)
  const [guardandoRolesUser, setGuardandoRolesUser] = useState(false)
  const [guardandoPermisoCodigo, setGuardandoPermisoCodigo] = useState<string | null>(null)

  // Carga inicial de catálogo y roles
  const cargarInicial = useCallback(async () => {
    setCargandoInicial(true)
    setError(null)
    try {
      const [cat, listaRoles] = await Promise.all([
        api<PermisoInfo[]>('/admin/permisos/catalogo'),
        api<RolAdmin[]>('/admin/roles'),
      ])
      setCatalogo(cat)
      setRoles(listaRoles)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar catálogo')
    } finally {
      setCargandoInicial(false)
    }
  }, [])

  useEffect(() => {
    void cargarInicial()
  }, [cargarInicial])

  // Carga de usuarios solo al abrir la pestaña "Por usuario"
  const cargarUsuarios = useCallback(async () => {
    setCargandoUsuarios(true)
    setError(null)
    try {
      const data = await api<UsuarioAdmin[]>('/admin/users')
      setUsuarios(data)
      setUsuariosCargados(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al cargar usuarios')
    } finally {
      setCargandoUsuarios(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'usuario' && !usuariosCargados) {
      void cargarUsuarios()
    }
  }, [tab, usuariosCargados, cargarUsuarios])

  // Carga de permisos del usuario seleccionado
  const cargarPermisosUsuario = useCallback(async (idUser: number) => {
    setCargandoPermisosUsuario(true)
    setError(null)
    try {
      const data = await api<PermisosUsuario>(`/admin/users/${idUser}/permisos`)
      setPermisosUsuario(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al cargar permisos del usuario')
    } finally {
      setCargandoPermisosUsuario(false)
    }
  }, [])

  const seleccionarUsuario = (idUser: number) => {
    if (idUser === idUsuarioSeleccionado) return
    setIdUsuarioSeleccionado(idUser)
    void cargarPermisosUsuario(idUser)
  }

  // Agrupación de permisos por módulo
  const modulos = useMemo(() => {
    const mapa = new Map<string, PermisoInfo[]>()
    for (const item of catalogo) {
      const grupo = mapa.get(item.modulo) ?? []
      grupo.push(item)
      mapa.set(item.modulo, grupo)
    }
    return Array.from(mapa.entries()).map(([modulo, items]) => ({ modulo, items }))
  }, [catalogo])

  // Filtrado de usuarios por nombre o email
  const usuariosFiltrados = useMemo(() => {
    const q = busquedaUsuario.trim().toLowerCase()
    if (!q) return usuarios
    return usuarios.filter(
      (u) =>
        u.nombreCompleto.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    )
  }, [usuarios, busquedaUsuario])

  // Modificar permisos del rol (matriz)
  const handleToggleRolPermiso = async (rol: RolAdmin, codigo: string) => {
    if (rol.nombreRol === 'ADMIN' && codigo === 'PERMISOS_GESTIONAR') {
      return
    }
    setError(null)
    setGuardandoRolId(rol.idRol)
    const tiene = rol.permisos.includes(codigo)
    const nuevosPermisos = tiene
      ? rol.permisos.filter((p) => p !== codigo)
      : [...rol.permisos, codigo]

    try {
      const actualizado = await api<RolAdmin>(`/admin/roles/${rol.idRol}/permisos`, {
        method: 'PUT',
        body: JSON.stringify({ permisos: nuevosPermisos }),
      })
      setRoles((prev) => prev.map((r) => (r.idRol === actualizado.idRol ? actualizado : r)))
      await recargarMe()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al actualizar el rol')
    } finally {
      setGuardandoRolId(null)
    }
  }

  // Modificar roles asignados a un usuario
  const handleToggleUserRol = async (nombreRol: string) => {
    if (!permisosUsuario) return
    const tiene = permisosUsuario.roles.includes(nombreRol)
    if (tiene && permisosUsuario.roles.length <= 1) {
      return
    }
    const nuevosRoles = tiene
      ? permisosUsuario.roles.filter((r) => r !== nombreRol)
      : [...permisosUsuario.roles, nombreRol]

    setGuardandoRolesUser(true)
    setError(null)
    try {
      const actualizado = await api<PermisosUsuario>(
        `/admin/users/${permisosUsuario.idUser}/roles`,
        {
          method: 'PUT',
          body: JSON.stringify({ roles: nuevosRoles }),
        }
      )
      setPermisosUsuario(actualizado)
      await recargarMe()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al actualizar roles del usuario')
    } finally {
      setGuardandoRolesUser(false)
    }
  }

  // Modificar ajuste individual de permiso para un usuario ('rol' | 'permitir' | 'denegar')
  const handleCambiarAjuste = async (codigo: string, nuevoEstado: EstadoPermisoUsuario) => {
    if (!permisosUsuario) return
    const estadoActual: EstadoPermisoUsuario = permisosUsuario.denegados.includes(codigo)
      ? 'denegar'
      : permisosUsuario.extra.includes(codigo)
      ? 'permitir'
      : 'rol'
    if (estadoActual === nuevoEstado) return

    setGuardandoPermisoCodigo(codigo)
    setError(null)
    try {
      await api<UsuarioAsignado>(
        `/admin/users/${permisosUsuario.idUser}/permisos/${encodeURIComponent(codigo)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ estado: nuevoEstado }),
        }
      )
      const refrescado = await api<PermisosUsuario>(`/admin/users/${permisosUsuario.idUser}/permisos`)
      setPermisosUsuario(refrescado)
      await recargarMe()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al actualizar permiso del usuario')
    } finally {
      setGuardandoPermisoCodigo(null)
    }
  }

  if (cargandoInicial) {
    return <Loading text="Cargando configuración de permisos..." />
  }

  return (
    <div className="admin-stack">
      <Alert type="error" onClose={() => setError(null)}>
        {error}
      </Alert>

      <Tabs
        tabs={[
          { value: 'rol', label: 'Por rol' },
          { value: 'usuario', label: 'Por usuario' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'rol' ? (
        <Card title="Permisos por rol">
          <p className="perm-matrix-hint">
            Marca qué roles tienen cada permiso. Los cambios se guardan al instante.
          </p>
          <div className="table-responsive perm-matrix-wrap">
            <table className="table perm-matrix table-stack">
              <thead>
                <tr>
                  <th>Permiso</th>
                  {roles.map((r) => (
                    <th key={r.idRol} className="perm-cell-center">
                      {r.nombreRol}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modulos.map((grupo) => (
                  <Fragment key={grupo.modulo}>
                    <tr className="perm-group-row">
                      <th colSpan={roles.length + 1}>{grupo.modulo}</th>
                    </tr>
                    {grupo.items.map((p) => (
                      <tr key={p.codigo}>
                        <td data-label="">
                          <div className="perm-meta">
                            <code className="perm-code">{p.codigo}</code>
                            <div className="perm-desc">{p.descripcion}</div>
                          </div>
                        </td>
                        {roles.map((rol) => {
                          const tiene = rol.permisos.includes(p.codigo)
                          const isRolAdminPermisos =
                            rol.nombreRol === 'ADMIN' && p.codigo === 'PERMISOS_GESTIONAR'
                          return (
                            <td key={rol.idRol} className="perm-cell-center" data-label={rol.nombreRol}>
                              <input
                                type="checkbox"
                                aria-label={`${rol.nombreRol} – ${p.codigo}`}
                                checked={tiene}
                                disabled={guardandoRolId === rol.idRol || isRolAdminPermisos}
                                onChange={() => void handleToggleRolPermiso(rol, p.codigo)}
                              />
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="perm-user-layout">
          {/* Izquierda: Buscador y lista de usuarios */}
          <Card
            title="Usuarios"
            actions={<Badge tone="neutral">{usuariosFiltrados.length}</Badge>}
          >
            <Input
              type="search"
              placeholder="Buscar usuario"
              value={busquedaUsuario}
              onChange={(e) => setBusquedaUsuario(e.target.value)}
              autoComplete="off"
            />
            {cargandoUsuarios ? (
              <Loading text="Cargando usuarios..." />
            ) : usuariosFiltrados.length === 0 ? (
              <EmptyState
                title="Sin usuarios"
                description="No se encontraron usuarios que coincidan con la búsqueda."
              />
            ) : (
              <div className="perm-user-list">
                {usuariosFiltrados.map((u) => {
                  const seleccionado = u.idUser === idUsuarioSeleccionado
                  return (
                    <button
                      key={u.idUser}
                      type="button"
                      className={cx('perm-user-item', seleccionado && 'is-active')}
                      aria-pressed={seleccionado}
                      onClick={() => seleccionarUsuario(u.idUser)}
                    >
                      <span className="perm-user-item-name">{u.nombreCompleto}</span>
                      <span className="perm-user-item-email">{u.email}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Derecha: Roles y permisos del usuario seleccionado */}
          <div className="perm-user-detail">
            {!idUsuarioSeleccionado ? (
              <Card>
                <EmptyState
                  title="Elige un usuario"
                  description="Selecciona un usuario de la lista de la izquierda para ver y ajustar sus roles y permisos."
                />
              </Card>
            ) : cargandoPermisosUsuario ? (
              <Card>
                <Loading text="Cargando permisos del usuario..." />
              </Card>
            ) : !permisosUsuario ? (
              <Card>
                <EmptyState
                  title="Usuario no encontrado"
                  description="No se pudieron cargar los datos del usuario seleccionado."
                />
              </Card>
            ) : (
              <>
                {/* Card Roles */}
                <Card
                  title="Roles"
                  subtitle={`${permisosUsuario.nombreCompleto} (${permisosUsuario.email})`}
                >
                  <div className="perm-role-chips">
                    {roles.map((r) => {
                      const tieneRol = permisosUsuario.roles.includes(r.nombreRol)
                      const esUltimoRol = tieneRol && permisosUsuario.roles.length <= 1
                      const deshabilitado = guardandoRolesUser || esUltimoRol
                      return (
                        <label
                          key={r.idRol}
                          className={cx('perm-role-chip', deshabilitado && 'disabled')}
                          title={esUltimoRol ? 'El usuario debe tener al menos un rol' : undefined}
                        >
                          <input
                            type="checkbox"
                            checked={tieneRol}
                            disabled={deshabilitado}
                            onChange={() => void handleToggleUserRol(r.nombreRol)}
                          />
                          <span>{r.nombreRol}</span>
                        </label>
                      )
                    })}
                  </div>
                </Card>

                {/* Card Permisos */}
                <Card
                  title="Permisos"
                  subtitle="Ajusta permisos individuales para permitir o denegar más allá de lo definido por el rol."
                >
                  <div className="table-responsive perm-matrix-wrap">
                    <table className="table perm-matrix">
                      <thead>
                        <tr>
                          <th>Permiso</th>
                          <th className="perm-cell-center">Por rol</th>
                          <th className="perm-cell-center">Ajuste</th>
                          <th className="perm-cell-center">Resultado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modulos.map((grupo) => (
                          <Fragment key={grupo.modulo}>
                            <tr className="perm-group-row">
                              <th colSpan={4}>{grupo.modulo}</th>
                            </tr>
                            {grupo.items.map((p) => {
                              const porRol = permisosUsuario.permisosRol.includes(p.codigo)
                              const estado: EstadoPermisoUsuario = permisosUsuario.denegados.includes(p.codigo)
                                ? 'denegar'
                                : permisosUsuario.extra.includes(p.codigo)
                                ? 'permitir'
                                : 'rol'
                              const efectivo = permisosUsuario.efectivos.includes(p.codigo)
                              const filaGuardando = guardandoPermisoCodigo === p.codigo

                              return (
                                <tr key={p.codigo}>
                                  <td>
                                    <div className="perm-meta">
                                      <code className="perm-code">{p.codigo}</code>
                                      <div className="perm-desc">{p.descripcion}</div>
                                    </div>
                                  </td>
                                  <td className="perm-cell-center">
                                    <Badge tone={porRol ? 'ok' : 'neutral'}>
                                      {porRol ? 'Sí' : 'No'}
                                    </Badge>
                                  </td>
                                  <td className="perm-cell-center">
                                    <div
                                      className="perm-seg"
                                      role="group"
                                      aria-label={`Ajuste para ${p.codigo}`}
                                    >
                                      <Button
                                        size="sm"
                                        variant={estado === 'rol' ? 'primary' : 'ghost'}
                                        className={cx('perm-seg-btn', estado === 'rol' && 'is-active')}
                                        disabled={filaGuardando}
                                        onClick={() => void handleCambiarAjuste(p.codigo, 'rol')}
                                      >
                                        Según rol
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant={estado === 'permitir' ? 'success' : 'ghost'}
                                        className={cx('perm-seg-btn', estado === 'permitir' && 'is-active')}
                                        disabled={filaGuardando}
                                        onClick={() => void handleCambiarAjuste(p.codigo, 'permitir')}
                                      >
                                        Permitir
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant={estado === 'denegar' ? 'danger' : 'ghost'}
                                        className={cx('perm-seg-btn', estado === 'denegar' && 'is-active')}
                                        disabled={filaGuardando}
                                        onClick={() => void handleCambiarAjuste(p.codigo, 'denegar')}
                                      >
                                        Denegar
                                      </Button>
                                    </div>
                                  </td>
                                  <td className="perm-cell-center">
                                    <Badge tone={efectivo ? 'ok' : 'danger'}>
                                      {efectivo ? 'Tiene acceso' : 'Sin acceso'}
                                    </Badge>
                                  </td>
                                </tr>
                              )
                            })}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
