import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { api, ApiError } from '../../lib/api'
import type { UsuarioAdmin } from '../../lib/types'
import { Can } from '../../components/Can'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FormGrid,
  Input,
  Loading,
  Modal,
} from '../../components/ui'

export function Usuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [numDoc, setNumDoc] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [creando, setCreando] = useState(false)

  const cargarUsuarios = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const lista = await api<UsuarioAdmin[]>('/admin/users')
      setUsuarios(lista)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargarUsuarios()
  }, [cargarUsuarios])

  const handleCrearAdmin = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMensajeOk(null)

    const dniLimpio = numDoc.trim()
    if (!/^\d{8}$/.test(dniLimpio)) {
      setError('El DNI debe tener exactamente 8 dígitos')
      return
    }
    if (!email.trim() || !password) {
      setError('Completa todos los campos obligatorios')
      return
    }

    setCreando(true)
    try {
      await api<unknown>('/auth/signAdmin', {
        method: 'POST',
        body: JSON.stringify({
          numDoc: dniLimpio,
          email: email.trim(),
          password,
        }),
      })
      setNumDoc('')
      setEmail('')
      setPassword('')
      setModalAbierto(false)
      setMensajeOk('Administrador creado correctamente')
      await cargarUsuarios()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCreando(false)
    }
  }

  return (
    <div className="admin-stack">
      <Alert type="error" onClose={() => setError(null)}>{error}</Alert>
      <Alert type="ok" onClose={() => setMensajeOk(null)}>{mensajeOk}</Alert>

      <Card
        title="Usuarios"
        actions={
          <Can permiso="ADMIN_CREAR">
            <Button onClick={() => setModalAbierto(true)}>Crear administrador</Button>
          </Can>
        }
      >
        {cargando ? (
          <Loading text="Cargando usuarios..." />
        ) : usuarios.length === 0 ? (
          <EmptyState title="No hay usuarios registrados." />
        ) : (
          <div className="table-responsive">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Email</th>
                  <th>Documento</th>
                  <th>Roles</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.idUser}>
                    <td data-label="Nombre">{u.nombreCompleto}</td>
                    <td data-label="Email">{u.email}</td>
                    <td data-label="Documento">{u.documento}</td>
                    <td data-label="Roles">
                      <div className="admin-roles-list">
                        {u.roles.map((r) => (
                          <Badge key={r.idRol}>{r.nombreRol}</Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Can permiso="ADMIN_CREAR">
        <Modal
          open={modalAbierto}
          title="Crear administrador"
          onClose={() => setModalAbierto(false)}
        >
          <form onSubmit={handleCrearAdmin}>
            <FormGrid cols={1}>
              <Input
                label="DNI (8 dígitos)"
                type="text"
                inputMode="numeric"
                maxLength={8}
                pattern="\d{8}"
                placeholder="12345678"
                value={numDoc}
                onChange={(e) => setNumDoc(e.target.value)}
                required
              />
              <Input
                label="Correo electrónico"
                type="email"
                placeholder="admin@vicky.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Contraseña"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </FormGrid>

            <div className="admin-form-actions">
              <Button variant="ghost" onClick={() => setModalAbierto(false)}>
                Cancelar
              </Button>
              <Can permiso="ADMIN_CREAR">
                <Button type="submit" loading={creando}>
                  Crear administrador
                </Button>
              </Can>
            </div>
          </form>
        </Modal>
      </Can>
    </div>
  )
}
