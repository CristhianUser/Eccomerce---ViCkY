import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Pencil, Trash2 } from 'lucide-react'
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
  PageHeader,
  StatCard,
} from '../components/ui'
import { PedidoDetalleModal } from '../components/PedidoDetalleModal'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Venta } from '../lib/types'
import './MisPedidos.css'

type TabEstado = 'todos' | 'pendientes' | 'aprobados' | 'rechazados_cancelados'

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

function renderEstadoBadge(pedido: Venta) {
  if (pedido.cancelado) {
    return <Badge tone="neutral">Cancelado</Badge>
  }
  if (pedido.aprobado === true) {
    return <Badge tone="ok">Aprobado</Badge>
  }
  if (pedido.aprobado === false) {
    return <Badge tone="danger">Rechazado</Badge>
  }
  return <Badge tone="warning">Pendiente</Badge>
}

function puedeEditarOCancelar(pedido: Venta): boolean {
  if (pedido.cancelado) return false
  if (pedido.aprobado !== null) return false
  return !pedido.mpPaymentId || pedido.mpEstado === 'rejected'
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

function formatearFechaCorta(fechaStr: string | null | undefined): string {
  if (!fechaStr) return '-'
  const d = new Date(fechaStr)
  if (isNaN(d.getTime())) return fechaStr
  const dia = String(d.getDate()).padStart(2, '0')
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const anio = d.getFullYear()
  return `${dia}/${mes}/${anio}`
}

function formatearMonto(monto: number): string {
  const partes = (monto || 0).toFixed(2).split('.')
  const entero = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `S/ ${entero}.${partes[1]}`
}

export function MisPedidos() {
  const { me, puede } = useAuth()
  const navigate = useNavigate()
  const [pedidos, setPedidos] = useState<Venta[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  // Filtros
  const [tab, setTab] = useState<TabEstado>('todos')
  const [busqueda, setBusqueda] = useState('')

  // Desplegado de filas
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({})

  // Modales
  const [pedidoDetalle, setPedidoDetalle] = useState<Venta | null>(null)
  const [pedidoEditar, setPedidoEditar] = useState<Venta | null>(null)
  const [cantidades, setCantidades] = useState<Record<string, number>>({})
  const [guardandoEdicion, setGuardandoEdicion] = useState(false)
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null)

  const [pedidoCancelar, setPedidoCancelar] = useState<Venta | null>(null)
  const [cancelando, setCancelando] = useState(false)

  const cargarPedidos = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const data = await api<Venta[]>('/orders/mis-pedidos')
      setPedidos(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar tus pedidos')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (!me || !puede('PEDIDO_VER')) {
      setCargando(false)
      return
    }

    void cargarPedidos()
  }, [me, puede, cargarPedidos])

  const toggleExpand = (id: string) => {
    setExpandidos((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Conteos y métricas
  const conteo = useMemo(() => {
    let pendientes = 0
    let aprobados = 0
    let rechazadosOCancelados = 0
    let totalComprado = 0

    for (const p of pedidos) {
      if (p.cancelado === true || p.aprobado === false) {
        rechazadosOCancelados++
      } else if (p.aprobado === true) {
        aprobados++
        totalComprado += p.ventaTotal || 0
      } else {
        pendientes++
      }
    }

    return {
      totalComprado,
      pendientes,
      aprobados,
      rechazadosOCancelados,
      todos: pedidos.length,
    }
  }, [pedidos])

  // Filtrado de pedidos
  const pedidosFiltrados = useMemo(() => {
    const term = busqueda.trim().toLowerCase()
    return pedidos.filter((p) => {
      if (tab === 'pendientes' && (p.aprobado !== null || p.cancelado)) return false
      if (tab === 'aprobados' && (p.aprobado !== true || p.cancelado)) return false
      if (tab === 'rechazados_cancelados' && !(p.cancelado === true || p.aprobado === false)) return false

      if (!term) return true
      const codigo = (p.idVenta || '').toLowerCase()
      const coincideProd = p.detalleVentas?.some((d) => {
        const nom = (d.varianteProducto?.tipoProducto?.nombreProducto || '').toLowerCase()
        const cod = (d.varianteProducto?.codigoVariante || '').toLowerCase()
        return nom.includes(term) || cod.includes(term)
      })
      return codigo.includes(term) || !!coincideProd
    })
  }, [pedidos, tab, busqueda])

  // Abrir modal de edición
  const abrirModalEditar = (pedido: Venta) => {
    const initial: Record<string, number> = {}
    pedido.detalleVentas?.forEach((det) => {
      if (det.varianteProducto?.codigoVariante) {
        initial[det.varianteProducto.codigoVariante] = det.productoCantidad
      }
    })
    setCantidades(initial)
    setErrorEdicion(null)
    setPedidoEditar(pedido)
  }

  const handleCambiarCantidad = (codigoVariante: string, nuevaCantidad: number) => {
    setCantidades((prev) => ({
      ...prev,
      [codigoVariante]: nuevaCantidad,
    }))
  }

  // Guardar edición de ítems
  const handleGuardarEdicion = async () => {
    if (!pedidoEditar) return
    setGuardandoEdicion(true)
    setErrorEdicion(null)
    try {
      const items = pedidoEditar.detalleVentas.map((det) => ({
        codigoVariante: det.varianteProducto.codigoVariante,
        cantidadVariante: cantidades[det.varianteProducto.codigoVariante] ?? det.productoCantidad,
      }))

      const actualizada = await api<Venta>(`/orders/${pedidoEditar.idVenta}/items`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
      })

      setPedidos((prev) =>
        prev.map((p) => (p.idVenta === actualizada.idVenta ? actualizada : p))
      )
      setMensajeOk(`Pedido #${actualizada.idVenta} actualizado correctamente`)
      setPedidoEditar(null)
    } catch (err) {
      setErrorEdicion(err instanceof ApiError ? err.message : 'Error al actualizar el pedido')
    } finally {
      setGuardandoEdicion(false)
    }
  }

  // Cancelar pedido
  const handleConfirmarCancelar = async () => {
    if (!pedidoCancelar) return
    setCancelando(true)
    setError(null)
    setMensajeOk(null)
    try {
      const actualizada = await api<Venta>(`/orders/${pedidoCancelar.idVenta}/cancelar`, {
        method: 'PATCH',
      })
      setPedidos((prev) =>
        prev.map((p) => (p.idVenta === actualizada.idVenta ? actualizada : p))
      )
      setMensajeOk(`Pedido #${actualizada.idVenta} cancelado correctamente`)
      setPedidoCancelar(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al cancelar el pedido')
    } finally {
      setCancelando(false)
    }
  }

  if (!me) {
    return (
      <Card
        className="mis-pedidos-auth-card my-8 text-center"
        title="Inicia sesión"
        subtitle="Debes iniciar sesión para consultar tus pedidos."
      >
        <Button variant="primary" onClick={() => navigate('/login')}>
          Iniciar sesión
        </Button>
      </Card>
    )
  }

  if (!puede('PEDIDO_VER')) {
    return (
      <Card
        className="mis-pedidos-auth-card my-8 text-center"
        title="Sin permisos"
      >
        <p className="muted">Tu rol no cuenta con permiso para consultar pedidos.</p>
      </Card>
    )
  }

  const totalCantidadEditando = pedidoEditar
    ? pedidoEditar.detalleVentas.reduce((acc, det) => {
        const cant = cantidades[det.varianteProducto?.codigoVariante] ?? det.productoCantidad
        return acc + cant
      }, 0)
    : 0

  const totalEstimadoEditando = pedidoEditar
    ? pedidoEditar.detalleVentas.reduce((acc, det) => {
        const cant = cantidades[det.varianteProducto?.codigoVariante] ?? det.productoCantidad
        return acc + cant * det.precioUnitario
      }, 0)
    : 0

  return (
    <div className="misped-stack">
      <PageHeader
        title="Mis pedidos"
        subtitle="Historial y detalle de compras realizadas"
      />

      {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}
      {mensajeOk && <Alert type="ok" onClose={() => setMensajeOk(null)}>{mensajeOk}</Alert>}

      {/* Fila de StatCards */}
      <div className="misped-stats-grid">
        <StatCard
          label="Total comprado"
          value={formatearMonto(conteo.totalComprado)}
          hint={
            conteo.aprobados === 1
              ? '1 pedido aprobado'
              : `${conteo.aprobados} pedidos aprobados`
          }
          highlight
          onClick={() => setTab((t) => (t === 'aprobados' ? 'todos' : 'aprobados'))}
        />
        <StatCard
          label="Pendientes"
          value={conteo.pendientes}
          active={tab === 'pendientes'}
          onClick={() => setTab((t) => (t === 'pendientes' ? 'todos' : 'pendientes'))}
        />
        <StatCard
          label="Aprobados"
          value={conteo.aprobados}
          active={tab === 'aprobados'}
          onClick={() => setTab((t) => (t === 'aprobados' ? 'todos' : 'aprobados'))}
        />
        <StatCard
          label="Rechazados / Cancelados"
          value={conteo.rechazadosOCancelados}
          active={tab === 'rechazados_cancelados'}
          onClick={() =>
            setTab((t) => (t === 'rechazados_cancelados' ? 'todos' : 'rechazados_cancelados'))
          }
        />
      </div>

      <Card title="Historial de compras">
        <div className="misped-toolbar">
          <div className="misped-search">
            <Input
              id="buscar-mis-pedidos"
              placeholder="Buscar por código de pedido o producto..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <Button
            variant={tab === 'todos' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setTab('todos')}
            className="misped-btn-todos"
          >
            Ver todos ({conteo.todos})
          </Button>
        </div>

        {cargando ? (
          <Loading text="Cargando tus pedidos..." />
        ) : pedidos.length === 0 ? (
          <EmptyState
            title="Aún no has realizado ningún pedido"
            description="Cuando realices una compra podrás ver su estado y detalles aquí."
            action={
              <Button variant="primary" onClick={() => navigate('/')}>
                Ir al catálogo
              </Button>
            }
          />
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
          <div className="misped-list">
            {pedidosFiltrados.map((pedido) => {
              const abierto = !!expandidos[pedido.idVenta]
              const totalUnidades =
                pedido.detalleVentas?.reduce((acc, d) => acc + d.productoCantidad, 0) ?? 0
              const tieneRevisiónOCancelación =
                pedido.cancelado ||
                pedido.aprobado !== null ||
                Boolean(pedido.fechaRevision) ||
                Boolean(pedido.revisadoPor) ||
                Boolean(pedido.motivoRechazo)

              return (
                <div key={pedido.idVenta} className={`misped-item ${abierto ? 'is-open' : ''}`}>
                  <div className="misped-row">
                    <button
                      type="button"
                      className="misped-row-toggle"
                      aria-expanded={abierto}
                      aria-controls={`pedido-detalles-${pedido.idVenta}`}
                      onClick={() => toggleExpand(pedido.idVenta)}
                    >
                      <ChevronRight
                        size={18}
                        className={`misped-chevron ${abierto ? 'is-open' : ''}`}
                      />
                      <span className="misped-codigo">#{pedido.idVenta}</span>
                      <span className="misped-fecha">{formatearFechaCorta(pedido.fechaCreacion)}</span>
                      <span className="misped-prods-count">
                        {totalUnidades} {totalUnidades === 1 ? 'producto' : 'productos'}
                      </span>
                      <span className="misped-total">S/ {pedido.ventaTotal.toFixed(2)}</span>
                      <div className="misped-badges">
                        {renderEstadoBadge(pedido)}
                        {renderMpBadge(pedido.mpEstado)}
                      </div>
                    </button>

                    <div className="misped-actions">
                      {pedido.aprobado === null &&
                        pedido.mpInitPoint &&
                        pedido.mpEstado !== 'approved' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              if (pedido.mpInitPoint) {
                                window.location.href = pedido.mpInitPoint
                              }
                            }}
                          >
                            Pagar con Mercado Pago
                          </Button>
                        )}

                      {puedeEditarOCancelar(pedido) && (
                        <>
                          <Button
                            variant="edit"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              abrirModalEditar(pedido)
                            }}
                          >
                            <Pencil size={14} />
                            Editar
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPedidoCancelar(pedido)
                            }}
                          >
                            <Trash2 size={14} />
                            Eliminar
                          </Button>
                        </>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPedidoDetalle(pedido)
                        }}
                      >
                        Ver detalle
                      </Button>
                    </div>
                  </div>

                  {abierto && (
                    <div id={`pedido-detalles-${pedido.idVenta}`} className="misped-expanded">
                      {/* Columna Entrega */}
                      <div className="misped-col">
                        <span className="misped-col-title">Entrega</span>
                        <div className="misped-entrega-info">
                          {pedido.direccionEntrega ? (
                            <>
                              <strong>{pedido.direccionEntrega}</strong>
                              {pedido.referenciaEntrega && (
                                <span className="muted">Ref: {pedido.referenciaEntrega}</span>
                              )}
                              {pedido.sede && (
                                <span className="muted">Sede: {pedido.sede.nombre}</span>
                              )}
                              <span className="muted">
                                {pedido.costoEnvio === 0
                                  ? 'Envío: Gratis'
                                  : `Envío: S/ ${pedido.costoEnvio?.toFixed(2)}`}
                                {pedido.minutosMin != null && pedido.minutosMax != null && (
                                  <> · Llega en {pedido.minutosMin}–{pedido.minutosMax} min</>
                                )}
                              </span>
                            </>
                          ) : (
                            <span className="muted">Sin datos de entrega</span>
                          )}
                        </div>
                      </div>

                      {/* Columna Productos */}
                      <div className="misped-col">
                        <span className="misped-col-title">
                          Productos ({totalUnidades} unid.)
                        </span>
                        <div className="misped-prods-list">
                          {pedido.detalleVentas?.map((det) => {
                            const prodNombre =
                              det.varianteProducto?.tipoProducto?.nombreProducto ?? 'Producto'
                            const talla = det.varianteProducto?.talla
                            const color = det.varianteProducto?.color
                            const variacion = [
                              talla && `Talla: ${talla}`,
                              color && `Color: ${color}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')

                            return (
                              <div key={det.id} className="misped-prod-row">
                                <div className="misped-prod-main">
                                  <span className="misped-prod-cant">
                                    {det.productoCantidad}x
                                  </span>
                                  <div>
                                    <div className="misped-prod-nombre">{prodNombre}</div>
                                    {variacion && (
                                      <div className="misped-prod-variante">{variacion}</div>
                                    )}
                                  </div>
                                </div>
                                <span className="misped-prod-subtotal">
                                  S/ {det.precioTotal.toFixed(2)}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Columna Estado / Revisión / Cancelación */}
                      {tieneRevisiónOCancelación && (
                        <div className="misped-col">
                          <span className="misped-col-title">
                            {pedido.cancelado ? 'Cancelación' : 'Revisión'}
                          </span>
                          <div className="misped-rev-info">
                            {pedido.revisadoPor && (
                              <div>
                                <span className="muted">Revisado por: </span>
                                <strong>{pedido.revisadoPor}</strong>
                              </div>
                            )}
                            {pedido.fechaRevision && (
                              <div>
                                <span className="muted">Fecha de revisión: </span>
                                <strong>{formatearFecha(pedido.fechaRevision)}</strong>
                              </div>
                            )}
                            {pedido.motivoRechazo && (
                              <div className="misped-rev-motivo">
                                <span className="muted">
                                  {pedido.cancelado
                                    ? 'Motivo de cancelación:'
                                    : 'Motivo de rechazo:'}
                                </span>
                                <p>{pedido.motivoRechazo}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* Modal Ver Detalle (componente global) */}
      <PedidoDetalleModal
        open={pedidoDetalle !== null}
        pedido={pedidoDetalle}
        onClose={() => setPedidoDetalle(null)}
        acciones={
          pedidoDetalle && puedeEditarOCancelar(pedidoDetalle) ? (
            <>
              <Button
                variant="edit"
                size="sm"
                onClick={() => {
                  const p = pedidoDetalle
                  setPedidoDetalle(null)
                  abrirModalEditar(p)
                }}
              >
                <Pencil size={14} />
                Editar pedido
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  const p = pedidoDetalle
                  setPedidoDetalle(null)
                  setPedidoCancelar(p)
                }}
              >
                <Trash2 size={14} />
                Cancelar pedido
              </Button>
            </>
          ) : undefined
        }
      />

      {/* Modal Editar Cantidades */}
      <Modal
        open={pedidoEditar !== null}
        title={`Editar pedido #${pedidoEditar?.idVenta ?? ''}`}
        subtitle="Modifica las cantidades de tus productos. Los productos con cantidad 0 serán retirados del pedido."
        onClose={() => {
          if (!guardandoEdicion) setPedidoEditar(null)
        }}
        size="md"
        footer={
          <>
            {totalCantidadEditando === 0 && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  const p = pedidoEditar
                  setPedidoEditar(null)
                  if (p) setPedidoCancelar(p)
                }}
              >
                Eliminar pedido
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => setPedidoEditar(null)}
              disabled={guardandoEdicion}
            >
              Cerrar
            </Button>
            <Button
              variant="primary"
              onClick={handleGuardarEdicion}
              loading={guardandoEdicion}
              disabled={totalCantidadEditando === 0}
            >
              Guardar cambios
            </Button>
          </>
        }
      >
        {errorEdicion && (
          <Alert type="error" onClose={() => setErrorEdicion(null)}>
            {errorEdicion}
          </Alert>
        )}

        {totalCantidadEditando === 0 && (
          <div className="misped-edit-empty-warning">
            <Alert type="warning">
              No puedes dejar el pedido vacío. Si deseas quitar todos los productos, utiliza la opción Eliminar pedido.
            </Alert>
          </div>
        )}

        <div className="misped-edit-list">
          {pedidoEditar?.detalleVentas.map((det) => {
            const cod = det.varianteProducto?.codigoVariante
            const cant = cantidades[cod] ?? det.productoCantidad
            const eliminado = cant === 0
            const nombre =
              det.varianteProducto?.tipoProducto?.nombreProducto ?? 'Producto'
            const talla = det.varianteProducto?.talla
            const color = det.varianteProducto?.color
            const variacion = [
              talla && `Talla: ${talla}`,
              color && `Color: ${color}`,
            ]
              .filter(Boolean)
              .join(' · ')
            const subtotal = cant * det.precioUnitario

            return (
              <div
                key={det.id}
                className={`misped-edit-item ${eliminado ? 'misped-edit-item-removed' : ''}`}
              >
                <div className="misped-edit-item-info">
                  <span
                    className={`misped-edit-item-nombre ${eliminado ? 'line-through' : ''}`}
                  >
                    {nombre}
                  </span>
                  <span className="misped-edit-item-meta">
                    {variacion} {cod && `· ${cod}`}
                  </span>
                  <span className="misped-edit-item-precio">
                    Precio unitario: S/ {det.precioUnitario.toFixed(2)}
                  </span>
                  {eliminado && (
                    <span className="misped-edit-item-tag-removed">
                      Se quitará del pedido
                    </span>
                  )}
                </div>

                <div className="misped-edit-controls">
                  <div className="misped-qty-selector">
                    <button
                      type="button"
                      className="misped-qty-btn"
                      onClick={() => handleCambiarCantidad(cod, Math.max(0, cant - 1))}
                      disabled={cant <= 0 || guardandoEdicion}
                      aria-label={`Disminuir cantidad de ${nombre}`}
                    >
                      −
                    </button>
                    <span className="misped-qty-val">{cant}</span>
                    <button
                      type="button"
                      className="misped-qty-btn"
                      onClick={() => handleCambiarCantidad(cod, cant + 1)}
                      disabled={guardandoEdicion}
                      aria-label={`Aumentar cantidad de ${nombre}`}
                    >
                      +
                    </button>
                  </div>
                  <span
                    className={`misped-edit-item-subtotal ${eliminado ? 'line-through' : ''}`}
                  >
                    S/ {subtotal.toFixed(2)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        <div className="misped-edit-summary">
          <div className="misped-edit-summary-row">
            <span>Total estimado de productos:</span>
            <strong>S/ {totalEstimadoEditando.toFixed(2)}</strong>
          </div>
          <p className="misped-edit-hint">
            * El costo de envío y el total definitivo se recalcularán automáticamente al guardar.
          </p>
        </div>
      </Modal>

      {/* Modal Confirmar Cancelación */}
      <ConfirmModal
        open={pedidoCancelar !== null}
        danger
        title="Cancelar pedido"
        message={`¿Cancelar el pedido #${pedidoCancelar?.idVenta}? Se devolverán los productos al stock.`}
        confirmText="Sí, cancelar pedido"
        loading={cancelando}
        onClose={() => setPedidoCancelar(null)}
        onConfirm={handleConfirmarCancelar}
      />
    </div>
  )
}
