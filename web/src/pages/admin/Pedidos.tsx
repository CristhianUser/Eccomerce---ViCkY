import { useState, useEffect, useCallback, useMemo } from 'react'
import './Pedidos.css'
import { Check, ChevronRight, Eye, MoreHorizontal, X } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import type { PedidoAdmin, Venta } from '../../lib/types'
import { Can } from '../../components/Can'
import { PedidoDetalleModal } from '../../components/PedidoDetalleModal'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Loading,
  Modal,
  StatCard,
  Textarea,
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

export function Pedidos() {
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  // Filtros
  const [tab, setTab] = useState<TabEstado>('pendientes')
  const [busqueda, setBusqueda] = useState('')

  // Desplegado y menú
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({})
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null)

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

  // Cierre de dropdown al hacer clic fuera o presionar Escape
  useEffect(() => {
    if (!menuAbierto) return
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('.admin-ped-menu-wrap')) {
        setMenuAbierto(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuAbierto(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuAbierto])

  const toggleExpand = (id: string) => {
    setExpandidos((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleMenu = (id: string) => {
    setMenuAbierto((prev) => (prev === id ? null : id))
  }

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

  // Estadísticas del mes actual (pedidos aprobados)
  const ahora = new Date()
  const mesActual = ahora.getMonth()
  const anioActual = ahora.getFullYear()

  const statsMes = useMemo(() => {
    let total = 0
    let cantidad = 0
    for (const p of pedidos) {
      if (p.pedido.aprobado === true && p.pedido.fechaCreacion) {
        const d = new Date(p.pedido.fechaCreacion)
        if (!isNaN(d.getTime()) && d.getMonth() === mesActual && d.getFullYear() === anioActual) {
          total += p.pedido.ventaTotal || 0
          cantidad++
        }
      }
    }
    return { total, cantidad }
  }, [pedidos, mesActual, anioActual])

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

      {/* Tarjetas KPI de resumen */}
      <div className="admin-ped-stats-grid">
        <StatCard
          label="Vendido este mes"
          value={formatearMonto(statsMes.total)}
          hint={`${statsMes.cantidad} ${statsMes.cantidad === 1 ? 'pedido aprobado' : 'pedidos aprobados'}`}
          highlight
        />
        <StatCard
          label="Pendientes"
          value={conteo.pendientes}
          active={tab === 'pendientes'}
          onClick={() => setTab('pendientes')}
        />
        <StatCard
          label="Aprobados"
          value={conteo.aprobados}
          active={tab === 'aprobados'}
          onClick={() => setTab('aprobados')}
        />
        <StatCard
          label="Rechazados"
          value={conteo.rechazados}
          active={tab === 'rechazados'}
          onClick={() => setTab('rechazados')}
        />
      </div>

      <Card title="Gestión de Pedidos">
        <div className="admin-ped-toolbar">
          <div className="admin-ped-search">
            <Input
              id="buscar-pedidos"
              placeholder="Buscar por cliente, correo o código..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <Button
            variant={tab === 'todos' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setTab('todos')}
            className="admin-ped-btn-todos"
          >
            Ver todos ({conteo.todos})
          </Button>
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
          <div className="admin-ped-list">
            {pedidosFiltrados.map((item) => {
              const { pedido, cliente, email } = item
              const abierto = !!expandidos[pedido.idVenta]
              const esCancelado = Boolean(pedido.cancelado)
              const estado = esCancelado
                ? 'Cancelado'
                : pedido.aprobado === true
                ? 'Aprobado'
                : pedido.aprobado === false
                ? 'Rechazado'
                : 'Pendiente'
              const tone = esCancelado
                ? 'neutral'
                : pedido.aprobado === true
                ? 'ok'
                : pedido.aprobado === false
                ? 'danger'
                : 'warning'
              const totalUnidades =
                pedido.detalleVentas?.reduce((acc, d) => acc + d.productoCantidad, 0) ?? 0
              const metodoNombre = pedido.pago?.metodo
                ? (pedido.pago.metodo.medioPago?.nombreMedio ?? 'Pago')
                : 'Mercado Pago'
              const tieneRevision =
                pedido.aprobado !== null ||
                Boolean(pedido.fechaRevision) ||
                Boolean(pedido.revisadoPor) ||
                Boolean(pedido.motivoRechazo)

              return (
                <div key={pedido.idVenta} className={`admin-ped-item ${abierto ? 'is-open' : ''}`}>
                  <div className="admin-ped-row">
                    <button
                      type="button"
                      className="admin-ped-row-toggle"
                      aria-expanded={abierto}
                      aria-controls={`pedido-detalles-${pedido.idVenta}`}
                      onClick={() => toggleExpand(pedido.idVenta)}
                    >
                      <ChevronRight size={18} className={`admin-ped-chevron ${abierto ? 'is-open' : ''}`} />
                      <span className="admin-ped-codigo">#{pedido.idVenta}</span>
                      <span className="admin-ped-cliente">
                        <strong className="admin-ped-cliente-nombre">{cliente || 'Sin cliente'}</strong>
                        {email && <span className="admin-ped-cliente-email">{email}</span>}
                      </span>
                      <span className="admin-ped-fecha">{formatearFechaCorta(pedido.fechaCreacion)}</span>
                      <span className="admin-ped-total">S/ {pedido.ventaTotal.toFixed(2)}</span>
                      <span className="admin-ped-metodo" title={metodoNombre}>{metodoNombre}</span>
                      <div className="admin-ped-badges">
                        <Badge tone={tone}>{estado}</Badge>
                        {renderMpBadge(pedido.mpEstado)}
                      </div>
                    </button>

                    <div className="admin-ped-menu-wrap">
                      <button
                        type="button"
                        className="admin-ped-more-btn"
                        aria-label={`Acciones del pedido #${pedido.idVenta}`}
                        aria-haspopup="menu"
                        aria-expanded={menuAbierto === pedido.idVenta}
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleMenu(pedido.idVenta)
                        }}
                      >
                        <MoreHorizontal size={18} />
                      </button>

                      {menuAbierto === pedido.idVenta && (
                        <div className="admin-ped-dropdown" role="menu">
                          <button
                            type="button"
                            className="admin-ped-menu-item"
                            role="menuitem"
                            onClick={() => {
                              setPedidoVer(item)
                              setMenuAbierto(null)
                            }}
                          >
                            <Eye size={16} />
                            <span>Ver detalle</span>
                          </button>

                          {pedido.aprobado === null && (
                            <Can permiso="PEDIDO_APROBAR">
                              <button
                                type="button"
                                className="admin-ped-menu-item admin-ped-menu-item-success"
                                role="menuitem"
                                onClick={() => {
                                  setPedidoAprobar(item)
                                  setMenuAbierto(null)
                                }}
                              >
                                <Check size={16} />
                                <span>Aprobar</span>
                              </button>
                              <button
                                type="button"
                                className="admin-ped-menu-item admin-ped-menu-item-danger"
                                role="menuitem"
                                onClick={() => {
                                  setPedidoRechazar(item)
                                  setMotivoRechazo('')
                                  setMenuAbierto(null)
                                }}
                              >
                                <X size={16} />
                                <span>Rechazar</span>
                              </button>
                            </Can>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {abierto && (
                    <div id={`pedido-detalles-${pedido.idVenta}`} className="admin-ped-expanded">
                      {/* Columna Entrega */}
                      <div className="admin-ped-col">
                        <span className="admin-ped-col-title">Entrega</span>
                        <div className="admin-ped-entrega-info">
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
                      <div className="admin-ped-col">
                        <span className="admin-ped-col-title">Productos ({totalUnidades} unid.)</span>
                        <div className="admin-ped-prods-list">
                          {pedido.detalleVentas?.map((det) => {
                            const prodNombre = det.varianteProducto?.tipoProducto?.nombreProducto ?? 'Producto'
                            const talla = det.varianteProducto?.talla
                            const color = det.varianteProducto?.color
                            const variacion = [talla && `Talla: ${talla}`, color && `Color: ${color}`].filter(Boolean).join(' · ')

                            return (
                              <div key={det.id} className="admin-ped-prod-row">
                                <div className="admin-ped-prod-main">
                                  <span className="admin-ped-prod-cant">{det.productoCantidad}x</span>
                                  <div>
                                    <div className="admin-ped-prod-nombre">{prodNombre}</div>
                                    {variacion && (
                                      <div className="admin-ped-prod-variante">{variacion}</div>
                                    )}
                                  </div>
                                </div>
                                <span className="admin-ped-prod-subtotal">S/ {det.precioTotal.toFixed(2)}</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Columna Revisión (si aplica) */}
                      {tieneRevision && (
                        <div className="admin-ped-col">
                          <span className="admin-ped-col-title">Revisión</span>
                          <div className="admin-ped-rev-info">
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
                              <div className="admin-ped-rev-motivo">
                                <span className="muted">Motivo de rechazo:</span>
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

      {/* Modal Ver Detalle */}
      <PedidoDetalleModal
        open={pedidoVer !== null}
        pedido={pedidoVer?.pedido ?? null}
        cliente={
          pedidoVer
            ? { nombre: pedidoVer.cliente, email: pedidoVer.email }
            : undefined
        }
        onClose={() => setPedidoVer(null)}
        acciones={
          pedidoVer?.pedido.aprobado === null ? (
            <Can permiso="PEDIDO_APROBAR">
              <Button
                variant="success"
                onClick={() => {
                  setPedidoAprobar(pedidoVer)
                  setPedidoVer(null)
                }}
              >
                <Check size={16} />
                Aprobar
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setPedidoRechazar(pedidoVer)
                  setMotivoRechazo('')
                  setPedidoVer(null)
                }}
              >
                <X size={16} />
                Rechazar
              </Button>
            </Can>
          ) : undefined
        }
      />

      {/* Modal Confirmar Aprobación */}
      <Modal
        open={pedidoAprobar !== null}
        title="Aprobar pedido"
        onClose={() => {
          if (!aprobando) setPedidoAprobar(null)
        }}
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setPedidoAprobar(null)}
              disabled={aprobando}
            >
              Cancelar
            </Button>
            <Button
              variant="success"
              loading={aprobando}
              onClick={handleAprobar}
            >
              <Check size={16} />
              Aprobar pedido
            </Button>
          </>
        }
      >
        <p>
          ¿Estás seguro de que deseas aprobar el pedido{' '}
          <strong>#{pedidoAprobar?.pedido.idVenta}</strong> de{' '}
          <strong>{pedidoAprobar?.cliente || 'Cliente'}</strong> por un total de{' '}
          <strong>S/ {pedidoAprobar?.pedido.ventaTotal.toFixed(2)}</strong>?
        </p>
      </Modal>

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
              <X size={16} />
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
