import { useState, useEffect, useCallback, useMemo } from 'react'
import { Check, Eye, X } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import type { PedidoAdmin, Venta } from '../../lib/types'
import { Can } from '../../components/Can'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  Input,
  Loading,
  Modal,
  Tabs,
  Textarea,
  IconButton,
} from '../../components/ui'

type TabEstado = 'pendientes' | 'aprobados' | 'rechazados' | 'todos'

function renderMpBadge(mpEstado: string | null | undefined) {
  if (!mpEstado) return null
  switch (mpEstado) {
    case 'approved':
      return <Badge tone="ok">Pagado MP</Badge>
    case 'pending':
    case 'in_process':
      return <Badge tone="neutral">Pago en proceso</Badge>
    case 'rejected':
      return <Badge tone="danger">Pago rechazado</Badge>
    case 'monto_distinto':
      return <Badge tone="warning">Monto no coincide</Badge>
    default:
      return <Badge tone="neutral">{mpEstado}</Badge>
  }
}

function formatearFecha(fechaStr: string | null | undefined): string {
  if (!fechaStr) return '-'
  const d = new Date(fechaStr)
  if (isNaN(d.getTime())) return fechaStr
  const dia = String(d.getDate()).padStart(2, '0')
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const anio = d.getFullYear()
  const horas = String(d.getHours()).padStart(2, '0')
  const minutos = String(d.getMinutes()).padStart(2, '0')
  return `${dia}/${mes}/${anio} ${horas}:${minutos}`
}

export function Pedidos() {
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  // Filtros
  const [tab, setTab] = useState<TabEstado>('pendientes')
  const [busqueda, setBusqueda] = useState('')

  // Modales
  const [pedidoVer, setPedidoVer] = useState<PedidoAdmin | null>(null)
  const [pedidoAprobar, setPedidoAprobar] = useState<PedidoAdmin | null>(null)
  const [aprobando, setAprobando] = useState(false)

  const [pedidoRechazar, setPedidoRechazar] = useState<PedidoAdmin | null>(null)
  const [motivoRechazo, setMotivoRechazo] = useState('')
  const [rechazando, setRechazando] = useState(false)

  const cargarPedidos = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const data = await api<PedidoAdmin[]>('/orders/todos')
      setPedidos(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar pedidos')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargarPedidos()
  }, [cargarPedidos])

  // Conteos por estado
  const conteo = useMemo(() => {
    let pendientes = 0
    let aprobados = 0
    let rechazados = 0
    for (const p of pedidos) {
      if (p.pedido.aprobado === true) aprobados++
      else if (p.pedido.aprobado === false) rechazados++
      else pendientes++
    }
    return {
      pendientes,
      aprobados,
      rechazados,
      todos: pedidos.length,
    }
  }, [pedidos])

  const tabs: { value: TabEstado; label: string }[] = [
    { value: 'pendientes', label: `Pendientes (${conteo.pendientes})` },
    { value: 'aprobados', label: `Aprobados (${conteo.aprobados})` },
    { value: 'rechazados', label: `Rechazados (${conteo.rechazados})` },
    { value: 'todos', label: `Todos (${conteo.todos})` },
  ]

  // Filtrado por tab y búsqueda (cliente, correo o código)
  const pedidosFiltrados = useMemo(() => {
    const term = busqueda.trim().toLowerCase()
    return pedidos.filter((p) => {
      if (tab === 'pendientes' && p.pedido.aprobado !== null) return false
      if (tab === 'aprobados' && p.pedido.aprobado !== true) return false
      if (tab === 'rechazados' && p.pedido.aprobado !== false) return false

      if (!term) return true
      const codigo = p.pedido.idVenta.toLowerCase()
      const cliente = (p.cliente ?? '').toLowerCase()
      const email = (p.email ?? '').toLowerCase()
      return codigo.includes(term) || cliente.includes(term) || email.includes(term)
    })
  }, [pedidos, tab, busqueda])

  // Aprobar pedido
  const handleAprobar = async () => {
    if (!pedidoAprobar) return
    setAprobando(true)
    setError(null)
    setMensajeOk(null)
    try {
      const actualizada = await api<Venta>(`/orders/${pedidoAprobar.pedido.idVenta}/revision`, {
        method: 'PATCH',
        body: JSON.stringify({ aprobado: true }),
      })
      setPedidos((prev) =>
        prev.map((p) =>
          p.pedido.idVenta === actualizada.idVenta ? { ...p, pedido: actualizada } : p
        )
      )
      setMensajeOk(`Pedido #${actualizada.idVenta} aprobado correctamente`)
      setPedidoAprobar(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al aprobar el pedido')
    } finally {
      setAprobando(false)
    }
  }

  // Rechazar pedido
  const longitudMotivo = motivoRechazo.trim().length
  const motivoValido = longitudMotivo >= 10 && longitudMotivo <= 500

  const handleRechazar = async () => {
    if (!pedidoRechazar || !motivoValido) return
    setRechazando(true)
    setError(null)
    setMensajeOk(null)
    try {
      const actualizada = await api<Venta>(`/orders/${pedidoRechazar.pedido.idVenta}/revision`, {
        method: 'PATCH',
        body: JSON.stringify({ aprobado: false, motivo: motivoRechazo.trim() }),
      })
      setPedidos((prev) =>
        prev.map((p) =>
          p.pedido.idVenta === actualizada.idVenta ? { ...p, pedido: actualizada } : p
        )
      )
      setMensajeOk(`Pedido #${actualizada.idVenta} rechazado. El stock fue retornado al catálogo.`)
      setPedidoRechazar(null)
      setMotivoRechazo('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al rechazar el pedido')
    } finally {
      setRechazando(false)
    }
  }

  return (
    <div className="admin-stack">
      <Alert type="error" onClose={() => setError(null)}>{error}</Alert>
      <Alert type="ok" onClose={() => setMensajeOk(null)}>{mensajeOk}</Alert>

      <Card title="Gestión de Pedidos">
        <div className="pedidos-toolbar">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
          <div className="pedidos-search">
            <Input
              id="buscar-pedidos"
              placeholder="Buscar por cliente, correo o código..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        {cargando ? (
          <Loading text="Cargando pedidos..." />
        ) : pedidos.length === 0 ? (
          <EmptyState title="No hay pedidos registrados en el sistema." />
        ) : pedidosFiltrados.length === 0 ? (
          <EmptyState
            title="No se encontraron pedidos"
            description={
              busqueda.trim()
                ? 'Ningún pedido coincide con la búsqueda ingresada.'
                : 'No hay pedidos con el estado seleccionado.'
            }
          />
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Entrega</th>
                  <th>Ítems</th>
                  <th className="text-right">Total</th>
                  <th>Método</th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pedidosFiltrados.map((item) => {
                  const { pedido, cliente, email } = item
                  const estado =
                    pedido.aprobado === true
                      ? 'Aprobado'
                      : pedido.aprobado === false
                      ? 'Rechazado'
                      : 'Pendiente'
                  const tone =
                    pedido.aprobado === true
                      ? 'ok'
                      : pedido.aprobado === false
                      ? 'danger'
                      : 'warning'
                  const totalUnidades =
                    pedido.detalleVentas?.reduce((acc, d) => acc + d.productoCantidad, 0) ?? 0

                  return (
                    <tr key={pedido.idVenta}>
                      <td>
                        <strong>#{pedido.idVenta}</strong>
                      </td>
                      <td>{formatearFecha(pedido.fechaCreacion)}</td>
                      <td>
                        <div>
                          <strong>{cliente || 'Sin cliente'}</strong>
                          {email && <div className="muted">{email}</div>}
                        </div>
                      </td>
                      <td>
                        {pedido.direccionEntrega ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.85rem' }}>
                            <strong>{pedido.direccionEntrega}</strong>
                            {pedido.referenciaEntrega && (
                              <span className="muted" style={{ fontSize: '0.78rem' }}>Ref: {pedido.referenciaEntrega}</span>
                            )}
                            {pedido.sede && (
                              <span className="muted" style={{ fontSize: '0.78rem' }}>Sede: {pedido.sede.nombre}</span>
                            )}
                            <span className="muted" style={{ fontSize: '0.78rem' }}>
                              {pedido.costoEnvio === 0 ? 'Envío: Gratis' : `Envío: S/ ${pedido.costoEnvio?.toFixed(2)}`}
                              {pedido.minutosMin != null && pedido.minutosMax != null && (
                                <> · Llega en {pedido.minutosMin}–{pedido.minutosMax} min</>
                              )}
                            </span>
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {totalUnidades} unid.
                        <div className="muted" style={{ fontSize: '0.75rem' }}>
                          ({pedido.detalleVentas?.length ?? 0} ref.)
                        </div>
                      </td>
                      <td className="text-right">
                        <span className="price">S/ {pedido.ventaTotal.toFixed(2)}</span>
                      </td>
                      <td>
                        {pedido.pago?.metodo ? (
                          <>
                            {pedido.pago.metodo.medioPago?.nombreMedio ?? 'Pago'}{' '}
                            <span className="muted">({pedido.pago.metodo.datosPago ?? '-'})</span>
                          </>
                        ) : (
                          <div>
                            <div>Mercado Pago</div>
                            {pedido.mpEstado && (
                              <div style={{ marginTop: '0.25rem' }}>{renderMpBadge(pedido.mpEstado)}</div>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <Badge tone={tone}>{estado}</Badge>
                      </td>
                      <td className="text-right">
                        <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                          <IconButton label="Ver pedido" variant="ghost" onClick={() => setPedidoVer(item)}>
                            <Eye size={18} strokeWidth={1.5} />
                          </IconButton>
                          {pedido.aprobado === null && (
                            <Can permiso="PEDIDO_APROBAR">
                              <IconButton label="Aprobar pedido" variant="success" onClick={() => setPedidoAprobar(item)}>
                                <Check size={18} strokeWidth={1.75} />
                              </IconButton>
                              <IconButton
                                label="Rechazar pedido"
                                variant="danger"
                                onClick={() => {
                                  setPedidoRechazar(item)
                                  setMotivoRechazo('')
                                }}
                              >
                                <X size={18} strokeWidth={1.75} />
                              </IconButton>
                            </Can>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Ver Detalle */}
      <Modal
        open={pedidoVer !== null}
        title={`Detalle del pedido #${pedidoVer?.pedido.idVenta ?? ''}`}
        subtitle={pedidoVer?.pedido.fechaCreacion ? `Realizado el ${formatearFecha(pedidoVer.pedido.fechaCreacion)}` : undefined}
        onClose={() => setPedidoVer(null)}
        size="lg"
        footer={
          <Button variant="ghost" onClick={() => setPedidoVer(null)}>
            Cerrar
          </Button>
        }
      >
        {pedidoVer && (
          <div>
            <div className="pedido-modal-meta">
              <div className="pedido-modal-meta-item">
                <span className="ui-label">Cliente</span>
                <strong>{pedidoVer.cliente || 'No especificado'}</strong>
                {pedidoVer.email && <span className="muted">{pedidoVer.email}</span>}
              </div>
              {pedidoVer.pedido.direccionEntrega && (
                <div className="pedido-modal-meta-item">
                  <span className="ui-label">Entrega</span>
                  <strong>{pedidoVer.pedido.direccionEntrega}</strong>
                  {pedidoVer.pedido.referenciaEntrega && (
                    <span className="muted">Ref: {pedidoVer.pedido.referenciaEntrega}</span>
                  )}
                  {pedidoVer.pedido.sede && (
                    <span className="muted">Sede: {pedidoVer.pedido.sede.nombre}</span>
                  )}
                  <span className="muted">
                    {pedidoVer.pedido.costoEnvio === 0
                      ? 'Envío: Gratis'
                      : `Envío: S/ ${pedidoVer.pedido.costoEnvio?.toFixed(2)}`}
                    {pedidoVer.pedido.minutosMin != null && pedidoVer.pedido.minutosMax != null && (
                      <> · Llega en {pedidoVer.pedido.minutosMin}–{pedidoVer.pedido.minutosMax} min</>
                    )}
                  </span>
                </div>
              )}
              <div className="pedido-modal-meta-item">
                <span className="ui-label">Método de pago</span>
                {pedidoVer.pedido.pago?.metodo ? (
                  <>
                    <strong>{pedidoVer.pedido.pago.metodo.medioPago?.nombreMedio ?? 'Pago'}</strong>
                    <span className="muted">{pedidoVer.pedido.pago.metodo.datosPago}</span>
                  </>
                ) : (
                  <>
                    <strong>Mercado Pago</strong>
                    {pedidoVer.pedido.mpEstado && (
                      <div style={{ marginTop: '0.25rem' }}>
                        {renderMpBadge(pedidoVer.pedido.mpEstado)}
                      </div>
                    )}
                    {pedidoVer.pedido.mpPaymentId && (
                      <div className="muted" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                        ID Pago: {pedidoVer.pedido.mpPaymentId}
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="pedido-modal-meta-item">
                <span className="ui-label">Estado</span>
                <div>
                  <Badge
                    tone={
                      pedidoVer.pedido.aprobado === true
                        ? 'ok'
                        : pedidoVer.pedido.aprobado === false
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {pedidoVer.pedido.aprobado === true
                      ? 'Aprobado'
                      : pedidoVer.pedido.aprobado === false
                      ? 'Rechazado'
                      : 'Pendiente'}
                  </Badge>
                </div>
              </div>
              <div className="pedido-modal-meta-item">
                <span className="ui-label">Total del pedido</span>
                <span className="price">S/ {pedidoVer.pedido.ventaTotal.toFixed(2)}</span>
              </div>
            </div>

            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Talla</th>
                    <th>Color</th>
                    <th className="text-right">Cantidad</th>
                    <th className="text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidoVer.pedido.detalleVentas?.map((det) => (
                    <tr key={det.id}>
                      <td>
                        <strong>{det.varianteProducto?.tipoProducto?.nombreProducto ?? 'Producto'}</strong>
                        <div className="muted" style={{ fontSize: '0.75rem' }}>
                          Cód: {det.varianteProducto?.codigoVariante ?? '-'}
                        </div>
                      </td>
                      <td>{det.varianteProducto?.talla ?? '-'}</td>
                      <td>{det.varianteProducto?.color ?? '-'}</td>
                      <td className="text-right">{det.productoCantidad}</td>
                      <td className="text-right">
                        S/ {det.precioTotal.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {pedidoVer.pedido.costoEnvio != null && (
                    <tr>
                      <td colSpan={4} className="text-right" style={{ color: 'var(--text-muted)' }}>
                        Envío:
                      </td>
                      <td className="text-right" style={{ color: 'var(--text-muted)' }}>
                        {pedidoVer.pedido.costoEnvio === 0 ? 'Gratis' : `S/ ${pedidoVer.pedido.costoEnvio.toFixed(2)}`}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={4} className="text-right" style={{ fontWeight: 600 }}>
                      Total:
                    </td>
                    <td className="text-right" style={{ fontWeight: 600 }}>
                      S/ {pedidoVer.pedido.ventaTotal.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {(pedidoVer.pedido.aprobado !== null ||
              pedidoVer.pedido.fechaRevision ||
              pedidoVer.pedido.revisadoPor) && (
              <div className="pedido-revision-box">
                <span className="ui-label">Información de revisión</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.5rem', fontSize: '0.875rem' }}>
                  <div>
                    <span className="muted">Revisado por: </span>
                    <strong>{pedidoVer.pedido.revisadoPor || 'No registrado'}</strong>
                  </div>
                  <div>
                    <span className="muted">Fecha de revisión: </span>
                    <strong>{formatearFecha(pedidoVer.pedido.fechaRevision)}</strong>
                  </div>
                </div>

                {pedidoVer.pedido.motivoRechazo && (
                  <div className="pedido-motivo-rechazo">
                    <strong>Motivo de rechazo:</strong>
                    <p style={{ marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>
                      {pedidoVer.pedido.motivoRechazo}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Confirmar Aprobación */}
      <ConfirmModal
        open={pedidoAprobar !== null}
        title="Aprobar pedido"
        message={
          <>
            ¿Estás seguro de que deseas aprobar el pedido{' '}
            <strong>#{pedidoAprobar?.pedido.idVenta}</strong> de{' '}
            <strong>{pedidoAprobar?.cliente || 'Cliente'}</strong> por un total de{' '}
            <strong>S/ {pedidoAprobar?.pedido.ventaTotal.toFixed(2)}</strong>?
          </>
        }
        confirmText="Aprobar pedido"
        loading={aprobando}
        onConfirm={handleAprobar}
        onClose={() => setPedidoAprobar(null)}
      />

      {/* Modal Rechazar Pedido */}
      <Modal
        open={pedidoRechazar !== null}
        title={`Rechazar pedido #${pedidoRechazar?.pedido.idVenta ?? ''}`}
        onClose={() => {
          if (!rechazando) {
            setPedidoRechazar(null)
            setMotivoRechazo('')
          }
        }}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setPedidoRechazar(null)
                setMotivoRechazo('')
              }}
              disabled={rechazando}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={!motivoValido}
              loading={rechazando}
              onClick={handleRechazar}
            >
              Rechazar pedido
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <Alert type="ok">El stock de estos productos vuelve al catálogo</Alert>

          <Textarea
            id="motivo-rechazo"
            label="Motivo del rechazo"
            placeholder="Describe el motivo del rechazo del pedido (entre 10 y 500 caracteres)..."
            value={motivoRechazo}
            onChange={(e) => setMotivoRechazo(e.target.value)}
            maxLength={500}
            rows={4}
            hint={`${longitudMotivo} / 500 caracteres${longitudMotivo < 10 ? ` (mínimo 10 caracteres, faltan ${10 - longitudMotivo})` : ''}`}
            error={
              longitudMotivo > 0 && longitudMotivo < 10
                ? 'El motivo debe tener al menos 10 caracteres'
                : undefined
            }
            required
          />
        </div>
      </Modal>
    </div>
  )
}
