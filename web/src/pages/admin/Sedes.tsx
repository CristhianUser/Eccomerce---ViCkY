import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { Ban, Pencil } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import type { Sede } from '../../lib/types'
import { Can } from '../../components/Can'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  FormGrid,
  Input,
  Loading,
  Modal,
  IconButton,
} from '../../components/ui'
import { MapaPin } from '../../components/ui/MapaPin'

export function Sedes() {
  const [sedes, setSedes] = useState<Sede[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [sedeEditar, setSedeEditar] = useState<Sede | null>(null)
  const [nombre, setNombre] = useState('')
  const [direccion, setDireccion] = useState('')
  const [latitud, setLatitud] = useState<number | null>(null)
  const [longitud, setLongitud] = useState<number | null>(null)
  const [activa, setActiva] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const [sedeDesactivar, setSedeDesactivar] = useState<Sede | null>(null)
  const [desactivando, setDesactivando] = useState(false)

  const cargarSedes = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const lista = await api<Sede[]>('/sedes')
      setSedes(lista)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar sedes')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargarSedes()
  }, [cargarSedes])

  const abrirNuevaSede = () => {
    setError(null)
    setMensajeOk(null)
    setSedeEditar(null)
    setNombre('')
    setDireccion('')
    setLatitud(null)
    setLongitud(null)
    setActiva(true)
    setModalAbierto(true)
  }

  const abrirEditarSede = (sede: Sede) => {
    setError(null)
    setMensajeOk(null)
    setSedeEditar(sede)
    setNombre(sede.nombre)
    setDireccion(sede.direccion)
    setLatitud(sede.latitud)
    setLongitud(sede.longitud)
    setActiva(sede.activa)
    setModalAbierto(true)
  }

  const cerrarModal = () => {
    if (guardando) return
    setModalAbierto(false)
    setSedeEditar(null)
  }

  const formularioValido =
    nombre.trim().length > 0 &&
    direccion.trim().length > 0 &&
    latitud !== null &&
    longitud !== null

  const handleGuardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!formularioValido || latitud === null || longitud === null) return

    setError(null)
    setMensajeOk(null)
    setGuardando(true)

    const payload = {
      nombre: nombre.trim(),
      direccion: direccion.trim(),
      latitud,
      longitud,
      activa,
    }

    try {
      if (sedeEditar) {
        await api<Sede>(`/sedes/${sedeEditar.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        setMensajeOk('Sede actualizada correctamente')
      } else {
        await api<Sede>('/sedes', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setMensajeOk('Sede creada correctamente')
      }
      setModalAbierto(false)
      setSedeEditar(null)
      await cargarSedes()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al guardar la sede')
    } finally {
      setGuardando(false)
    }
  }

  const handleDesactivar = async () => {
    if (!sedeDesactivar) return
    setError(null)
    setMensajeOk(null)
    setDesactivando(true)
    try {
      await api<void>(`/sedes/${sedeDesactivar.id}`, {
        method: 'DELETE',
      })
      setMensajeOk(`Sede "${sedeDesactivar.nombre}" desactivada correctamente`)
      setSedeDesactivar(null)
      await cargarSedes()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al desactivar la sede')
    } finally {
      setDesactivando(false)
    }
  }

  return (
    <div className="admin-stack">
      <Alert type="error" onClose={() => setError(null)}>{error}</Alert>
      <Alert type="ok" onClose={() => setMensajeOk(null)}>{mensajeOk}</Alert>

      <Card
        title="Sedes"
        actions={
          <Can permiso="SEDE_GESTIONAR">
            <Button onClick={abrirNuevaSede}>Nueva sede</Button>
          </Can>
        }
      >
        {cargando ? (
          <Loading text="Cargando sedes..." />
        ) : sedes.length === 0 ? (
          <EmptyState title="Aún no hay sedes: sin sedes activas no se pueden hacer pedidos" />
        ) : (
          <div className="table-responsive">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Dirección</th>
                  <th>Coordenadas</th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sedes.map((sede) => (
                  <tr key={sede.id}>
                    <td data-label="Nombre">
                      <strong>{sede.nombre}</strong>
                    </td>
                    <td data-label="Dirección">{sede.direccion}</td>
                    <td data-label="Coordenadas" className="sede-coords">
                      {sede.latitud.toFixed(4)}, {sede.longitud.toFixed(4)}
                    </td>
                    <td data-label="Estado">
                      <Badge tone={sede.activa ? 'ok' : 'neutral'}>
                        {sede.activa ? 'Activa' : 'Inactiva'}
                      </Badge>
                    </td>
                    <td data-label="Acciones" className="text-right">
                      <Can permiso="SEDE_GESTIONAR">
                        <div className="admin-row-actions admin-row-actions-end">
                          <IconButton label="Editar sede" variant="edit" onClick={() => abrirEditarSede(sede)}>
                            <Pencil size={18} strokeWidth={1.5} />
                          </IconButton>
                          <IconButton
                            label="Desactivar sede"
                            variant="danger"
                            disabled={!sede.activa}
                            onClick={() => setSedeDesactivar(sede)}
                          >
                            <Ban size={18} strokeWidth={1.5} />
                          </IconButton>
                        </div>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Can permiso="SEDE_GESTIONAR">
        <Modal
          open={modalAbierto}
          title={sedeEditar ? 'Editar sede' : 'Nueva sede'}
          onClose={cerrarModal}
        >
          <form onSubmit={handleGuardar} className="sede-form">
            <FormGrid cols={1}>
              <Input
                label="Nombre"
                type="text"
                placeholder="Ej. Sede Miraflores"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
              <Input
                label="Dirección"
                type="text"
                placeholder="Ej. Av. Larco 345, Miraflores"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                required
              />
            </FormGrid>

            <div className="ui-field">
              <span className="ui-label">Ubicación en el mapa</span>
              <MapaPin
                key={sedeEditar?.id ?? 'nueva'}
                lat={latitud}
                lng={longitud}
                onChange={(la, lo) => {
                  setLatitud(la)
                  setLongitud(lo)
                }}
                alto={260}
              />
            </div>

            <label className="sede-check-activa">
              <input
                type="checkbox"
                checked={activa}
                onChange={(e) => setActiva(e.target.checked)}
              />
              <span>Activa</span>
            </label>

            <div className="admin-form-actions">
              <Button variant="ghost" onClick={cerrarModal} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!formularioValido} loading={guardando}>
                Guardar
              </Button>
            </div>
          </form>
        </Modal>

        <ConfirmModal
          open={sedeDesactivar !== null}
          title={sedeDesactivar ? `Desactivar ${sedeDesactivar.nombre}` : 'Desactivar sede'}
          message="Los pedidos nuevos ya no saldrán de esta sede"
          confirmText="Desactivar"
          danger
          loading={desactivando}
          onConfirm={() => void handleDesactivar()}
          onClose={() => {
            if (!desactivando) setSedeDesactivar(null)
          }}
        />
      </Can>
    </div>
  )
}
