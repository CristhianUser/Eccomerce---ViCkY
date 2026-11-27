import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Save, Shield, User, X } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { PermisoInfo, PermisosUsuario, RolAdmin, UsuarioAdmin } from '../../lib/types'
import { Can } from '../../components/Can'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Loading,
  Select,
  Tabs,
} from '../../components/ui'

type ModoPermisos = 'rol' | 'usuario'
type EstadoPermisoUsuario = 'rol' | 'permitir' | 'denegar'

const ROLES_FIJOS = ['USER', 'MANAGER', 'ADMIN'] as const

export function Permisos() {
  const { recargarMe } = useAuth()
  const [modo, setModo] = useState<ModoPermisos>('rol')

  const [catalogo, setCatalogo] = useState<PermisoInfo[]>([])
  const [roles, setRoles] = useState<RolAdmin[]>([])
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [cargandoInicial, setCargandoInicial] = useState(true)
  const [cargandoUsuarios, setCargandoUsuarios] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  // Estado "Por rol"
  const [rolIdSeleccionado, setRolIdSeleccionado] = useState<string>('')
  const [permisosRolEdit, setPermisosRolEdit] = useState<string[]>([])
  const [guardandoRol, setGuardandoRol] = useState(false)

  // Estado "Por usuario"
  const [busquedaUsuario, setBusquedaUsuario] = useState('')
  const [usuarioSeleccionadoId, setUsuarioSeleccionadoId] = useState<number | null>(null)
  const [permisosUsuario, setPermisosUsuario] = useState<PermisosUsuario | null>(null)
  const [cargandoPermisosUsuario, setCargandoPermisosUsuario] = useState(false)
  const [rolesUsuarioEdit, setRolesUsuarioEdit] = useState<string[]>([])
  const [extraEdit, setExtraEdit] = useState<string[]>([])
  const [denegadosEdit, setDenegadosEdit] = useState<string[]>([])
  const [guardandoRolesUsuario, setGuardandoRolesUsuario] = useState(false)
  const [guardandoPermisosUsuario, setGuardandoPermisosUsuario] = useState(false)

  const cargarCatalogoYRoles = useCallback(async () => {
    setCargandoInicial(true)
    setError(null)
    try {
      const [cat, listaRoles] = await Promise.all([
        api<PermisoInfo[]>('/admin/permisos/catalogo'),
        api<RolAdmin[]>('/admin/roles'),
      ])
      setCatalogo(cat)
      setRoles(listaRoles)
      if (listaRoles.length > 0) {
        setRolIdSeleccionado(String(listaRoles[0].idRol))
        setPermisosRolEdit(listaRoles[0].permisos)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargandoInicial(false)
    }
  }, [])

  const cargarUsuarios = useCallback(async () => {
    setCargandoUsuarios(true)
    try {
      const lista = await api<UsuarioAdmin[]>('/admin/users')
      setUsuarios(lista)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargandoUsuarios(false)
    }
  }, [])

  useEffect(() => {
    void cargarCatalogoYRoles()
  }, [cargarCatalogoYRoles])

  useEffect(() => {
    if (modo === 'usuario' && usuarios.length === 0 && !cargandoUsuarios) {
      void cargarUsuarios()
    }
  }, [modo, usuarios.length, cargandoUsuarios, cargarUsuarios])

  const modulos = useMemo(() => {
    const mapa = new Map<string, PermisoInfo[]>()
    for (const item of catalogo) {
      const grupo = mapa.get(item.modulo) ?? []
      grupo.push(item)
      mapa.set(item.modulo, grupo)
    }
    return Array.from(mapa.entries()).map(([modulo, items]) => ({ modulo, items }))
  }, [catalogo])

  const rolActual = useMemo(
    () => roles.find((r) => String(r.idRol) === rolIdSeleccionado) ?? null,
    [roles, rolIdSeleccionado]
  )

  const hayCambiosRol = useMemo(() => {
    if (!rolActual) return false
    const original = new Set(rolActual.permisos)
    if (original.size !== permisosRolEdit.length) return true
    return permisosRolEdit.some((p) => !original.has(p))
  }, [rolActual, permisosRolEdit])

  const handleSeleccionarRol = (nuevoId: string) => {
    setRolIdSeleccionado(nuevoId)
    setError(null)
    setMensajeOk(null)
    const encontrado = roles.find((r) => String(r.idRol) === nuevoId)
    setPermisosRolEdit(encontrado ? encontrado.permisos : [])
  }

  const togglePermisoRol = (codigo: string) => {
    setPermisosRolEdit((prev) =>
      prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo]
    )
  }

  const handleGuardarRol = async () => {
    if (!rolActual) return
    setError(null)
    setMensajeOk(null)
    setGuardandoRol(true)
    try {
      const actualizado = await api<RolAdmin>(`/admin/roles/${rolActual.idRol}/permisos`, {
        method: 'PUT',
        body: JSON.stringify({ permisos: permisosRolEdit }),
      })
      setRoles((prev) => prev.map((r) => (r.idRol === actualizado.idRol ? actualizado : r)))
      setPermisosRolEdit(actualizado.permisos)
      setMensajeOk(`Permisos del rol ${actualizado.nombreRol} actualizados correctamente`)
      await recargarMe()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setGuardandoRol(false)
    }
  }

  const usuariosFiltrados = useMemo(() => {
    const q = busquedaUsuario.trim().toLowerCase()
    if (!q) return usuarios
    return usuarios.filter(
      (u) =>
        u.nombreCompleto.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    )
  }, [usuarios, busquedaUsuario])

  const aplicarPermisosUsuario = (datos: PermisosUsuario) => {
    setPermisosUsuario(datos)
    setRolesUsuarioEdit(datos.roles)
    setExtraEdit(datos.extra)
    setDenegadosEdit(datos.denegados)
  }

  const seleccionarUsuario = async (idUser: number) => {
    setUsuarioSeleccionadoId(idUser)
    setError(null)
    setMensajeOk(null)
    setCargandoPermisosUsuario(true)
    try {
      const datos = await api<PermisosUsuario>(`/admin/users/${idUser}/permisos`)
      aplicarPermisosUsuario(datos)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargandoPermisosUsuario(false)
    }
  }

  const toggleRolUsuario = (nombreRol: string) => {
    setRolesUsuarioEdit((prev) =>
      prev.includes(nombreRol) ? prev.filter((r) => r !== nombreRol) : [...prev, nombreRol]
    )
  }

  const handleGuardarRolesUsuario = async () => {
    if (!permisosUsuario) return
    setError(null)
    setMensajeOk(null)
    setGuardandoRolesUsuario(true)
    try {
      const actualizado = await api<PermisosUsuario>(
        `/admin/users/${permisosUsuario.idUser}/roles`,
        {
          method: 'PUT',
          body: JSON.stringify({ roles: rolesUsuarioEdit }),
        }
      )
      aplicarPermisosUsuario(actualizado)
      setUsuarios((prev) =>
        prev.map((u) =>
          u.idUser === actualizado.idUser
            ? {
                ...u,
                roles: actualizado.roles.map((nombreRol, idx) => {
                  const infoRol = roles.find((r) => r.nombreRol === nombreRol)
                  return {
                    idRol: infoRol?.idRol ?? idx + 1,
                    nombreRol,
                    permisos: infoRol?.permisos ?? [],
                  }
                }),
              }
            : u
        )
      )
      setMensajeOk(`Roles de ${actualizado.nombreCompleto} actualizados correctamente`)
      await recargarMe()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setGuardandoRolesUsuario(false)
    }
  }

  const obtenerEstadoPermiso = (codigo: string): EstadoPermisoUsuario => {
    if (extraEdit.includes(codigo)) return 'permitir'
    if (denegadosEdit.includes(codigo)) return 'denegar'
    return 'rol'
  }

  const cambiarEstadoPermiso = (codigo: string, nuevoEstado: EstadoPermisoUsuario) => {
    if (nuevoEstado === 'rol') {
      setExtraEdit((prev) => prev.filter((c) => c !== codigo))
      setDenegadosEdit((prev) => prev.filter((c) => c !== codigo))
    } else if (nuevoEstado === 'permitir') {
      setDenegadosEdit((prev) => prev.filter((c) => c !== codigo))
      setExtraEdit((prev) => (prev.includes(codigo) ? prev : [...prev, codigo]))
    } else {
      setExtraEdit((prev) => prev.filter((c) => c !== codigo))
      setDenegadosEdit((prev) => (prev.includes(codigo) ? prev : [...prev, codigo]))
    }
  }

  const handleGuardarPermisosUsuario = async () => {
    if (!permisosUsuario) return
    setError(null)
    setMensajeOk(null)
    setGuardandoPermisosUsuario(true)
    try {
      const actualizado = await api<PermisosUsuario>(
        `/admin/users/${permisosUsuario.idUser}/permisos`,
        {
          method: 'PUT',
          body: JSON.stringify({ extra: extraEdit, denegados: denegadosEdit }),
        }
      )
      aplicarPermisosUsuario(actualizado)
      setMensajeOk(`Permisos de ${actualizado.nombreCompleto} actualizados correctamente`)
      await recargarMe()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setGuardandoPermisosUsuario(false)
    }
  }

  if (cargandoInicial) {
    return <Loading text="Cargando configuración de permisos..." />
  }

  const opcionesRoles = roles.map((r) => ({ value: String(r.idRol), label: r.nombreRol }))

  return (
    <div className="admin-stack">
      <Alert type="error" onClose={() => setError(null)}>{error}</Alert>
      <Alert type="ok" onClose={() => setMensajeOk(null)}>{mensajeOk}</Alert>

      <Tabs
        tabs={[
          { value: 'rol', label: 'Por rol' },
          { value: 'usuario', label: 'Por usuario' },
        ]}
        value={modo}
        onChange={(nuevoModo) => {
          setModo(nuevoModo)
          setError(null)
          setMensajeOk(null)
        }}
      />

      {modo === 'rol' && (
        <div className="admin-stack">
          <Card title="Seleccionar rol">
            <div className="perm-role-toolbar">
              <div className="perm-role-select">
                <Select
                  label="Rol"
                  value={rolIdSeleccionado}
                  onChange={(e) => handleSeleccionarRol(e.target.value)}
                  options={opcionesRoles}
                />
              </div>
              <Can permiso="PERMISOS_GESTIONAR">
                <Button
                  onClick={() => void handleGuardarRol()}
                  disabled={!hayCambiosRol}
                  loading={guardandoRol}
                >
                  <Save size={18} strokeWidth={1.5} className="admin-icon" />
                  Guardar cambios
                </Button>
              </Can>
            </div>
          </Card>

          <div className="perm-modules-grid">
            {modulos.map((grupo) => (
              <Card key={grupo.modulo} title={grupo.modulo}>
                <div className="perm-check-list">
                  {grupo.items.map((p) => {
                    const activo = permisosRolEdit.includes(p.codigo)
                    return (
                      <label key={p.codigo} className="perm-check-item">
                        <input
                          type="checkbox"
                          checked={activo}
                          onChange={() => togglePermisoRol(p.codigo)}
                        />
                        <div className="perm-check-text">
                          <Badge>{p.codigo}</Badge>
                          <span className="perm-desc">{p.descripcion}</span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {modo === 'usuario' && (
        <div className="perm-layout">
          <div className="perm-user-list">
            <Card title="Usuarios">
              <div className="admin-stack">
                <Input
                  label="Buscar usuario"
                  type="search"
                  placeholder="Filtrar por nombre o email..."
                  value={busquedaUsuario}
                  onChange={(e) => setBusquedaUsuario(e.target.value)}
                />

                {cargandoUsuarios ? (
                  <Loading text="Cargando usuarios..." />
                ) : usuariosFiltrados.length === 0 ? (
                  <EmptyState title="No se encontraron usuarios" />
                ) : (
                  <div className="perm-user-items">
                    {usuariosFiltrados.map((u) => {
                      const seleccionado = usuarioSeleccionadoId === u.idUser
                      return (
                        <Can key={u.idUser} permiso="PERMISOS_GESTIONAR">
                          <Button
                            variant={seleccionado ? 'primary' : 'ghost'}
                            block
                            className="perm-user-btn"
                            onClick={() => void seleccionarUsuario(u.idUser)}
                          >
                            <div className="perm-user-btn-content">
                              <div className="perm-user-name">
                                <User size={18} strokeWidth={1.5} className="admin-icon" />
                                <span>{u.nombreCompleto}</span>
                              </div>
                              <div className="perm-user-email">{u.email}</div>
                              <div className="admin-roles-list">
                                {u.roles.map((r) => (
                                  <Badge key={r.idRol}>{r.nombreRol}</Badge>
                                ))}
                              </div>
                            </div>
                          </Button>
                        </Can>
                      )
                    })}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div className="perm-matrix">
            {cargandoPermisosUsuario ? (
              <Card>
                <Loading text="Cargando permisos del usuario..." />
              </Card>
            ) : !permisosUsuario ? (
              <Card>
                <EmptyState
                  title="Selecciona un usuario"
                  description="Elige un usuario de la lista para configurar sus roles y permisos."
                />
              </Card>
            ) : (
              <div className="admin-stack">
                <Card
                  title={`Roles de ${permisosUsuario.nombreCompleto}`}
                  subtitle={permisosUsuario.email}
                  actions={
                    <Can permiso="PERMISOS_GESTIONAR">
                      <Button
                        size="sm"
                        loading={guardandoRolesUsuario}
                        onClick={() => void handleGuardarRolesUsuario()}
                      >
                        <Save size={18} strokeWidth={1.5} className="admin-icon" />
                        Guardar roles
                      </Button>
                    </Can>
                  }
                >
                  <div className="perm-roles-checks">
                    {ROLES_FIJOS.map((nombreRol) => (
                      <label key={nombreRol} className="perm-role-checkbox">
                        <input
                          type="checkbox"
                          checked={rolesUsuarioEdit.includes(nombreRol)}
                          onChange={() => toggleRolUsuario(nombreRol)}
                        />
                        <Badge>{nombreRol}</Badge>
                      </label>
                    ))}
                  </div>
                </Card>

                {modulos.map((grupo) => (
                  <Card key={grupo.modulo} title={grupo.modulo}>
                    <div className="table-responsive">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Permiso</th>
                            <th>Ajuste</th>
                            <th className="text-right">Efectivo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {grupo.items.map((p) => {
                            const enRol = permisosUsuario.permisosRol.includes(p.codigo)
                            const estado = obtenerEstadoPermiso(p.codigo)
                            const enExtra = estado === 'permitir'
                            const enDenegados = estado === 'denegar'
                            const efectivo = (enRol || enExtra) && !enDenegados

                            return (
                              <tr key={p.codigo}>
                                <td>
                                  <div className="perm-cell-info">
                                    <Badge>{p.codigo}</Badge>
                                    <span className="perm-desc">{p.descripcion}</span>
                                  </div>
                                </td>
                                <td>
                                  <Can permiso="PERMISOS_GESTIONAR">
                                    <div className="perm-seg" role="group" aria-label={`Ajuste de ${p.codigo}`}>
                                      <Button
                                        size="sm"
                                        variant={estado === 'rol' ? 'primary' : 'ghost'}
                                        className="perm-seg-btn"
                                        onClick={() => cambiarEstadoPermiso(p.codigo, 'rol')}
                                      >
                                        <Shield size={18} strokeWidth={1.5} className="admin-icon" />
                                        Del rol ({enRol ? '✓' : '—'})
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant={estado === 'permitir' ? 'primary' : 'ghost'}
                                        className="perm-seg-btn"
                                        onClick={() => cambiarEstadoPermiso(p.codigo, 'permitir')}
                                      >
                                        <Check size={18} strokeWidth={1.5} className="admin-icon" />
                                        Permitir
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant={estado === 'denegar' ? 'danger' : 'ghost'}
                                        className="perm-seg-btn"
                                        onClick={() => cambiarEstadoPermiso(p.codigo, 'denegar')}
                                      >
                                        <X size={18} strokeWidth={1.5} className="admin-icon" />
                                        Denegar
                                      </Button>
                                    </div>
                                  </Can>
                                </td>
                                <td className="text-right">
                                  <Badge tone={efectivo ? 'ok' : 'neutral'}>
                                    {efectivo ? 'Sí' : 'No'}
                                  </Badge>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                ))}

                <div className="admin-form-actions">
                  <Can permiso="PERMISOS_GESTIONAR">
                    <Button
                      loading={guardandoPermisosUsuario}
                      onClick={() => void handleGuardarPermisosUsuario()}
                    >
                      <Save size={18} strokeWidth={1.5} className="admin-icon" />
                      Guardar permisos
                    </Button>
                  </Can>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
