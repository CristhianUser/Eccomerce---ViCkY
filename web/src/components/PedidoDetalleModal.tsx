import type { JSX, ReactNode } from 'react'
import type { Venta } from '../lib/types'
import { Alert, Badge, Button, Modal } from './ui'
import './PedidoDetalleModal.css'

function formatearFechaHora(fechaStr: string | null | undefined): string {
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

export function PedidoDetalleModal(props: {
  open: boolean
  pedido: Venta | null
  cliente?: { nombre: string | null; email: string | null }
  onClose: () => void
  acciones?: ReactNode
}): JSX.Element {
  const { open, pedido, cliente, onClose, acciones } = props

  const esCancelado = Boolean(pedido?.cancelado)
  const estadoTexto = esCancelado
    ? 'Cancelado'
    : pedido?.aprobado === true
    ? 'Aprobado'
    : pedido?.aprobado === false
    ? 'Rechazado'
    : 'Pendiente'

  const estadoTone: 'neutral' | 'ok' | 'danger' | 'warning' = esCancelado
    ? 'neutral'
    : pedido?.aprobado === true
    ? 'ok'
    : pedido?.aprobado === false
    ? 'danger'
    : 'warning'

  const detalles = pedido?.detalleVentas ?? []
  const totalUnidades = detalles.reduce((acc, d) => acc + d.productoCantidad, 0)
  const subtotalProductos =
    detalles.length > 0
      ? detalles.reduce((acc, d) => acc + d.precioTotal, 0)
      : (pedido?.ventaTotal ?? 0) - (pedido?.costoEnvio ?? 0)

  const envioTexto =
    pedido?.costoEnvio == null || pedido.costoEnvio === 0
      ? 'Gratis'
      : `S/ ${pedido.costoEnvio.toFixed(2)}`

  const subtitle = pedido
    ? `${pedido.fechaCreacion ? `Realizado el ${formatearFechaHora(pedido.fechaCreacion)} · ` : ''}Estado: ${estadoTexto}`
    : undefined

  return (
    <Modal
      open={open && pedido !== null}
      title={pedido ? `Pedido #${pedido.idVenta}` : 'Detalle del pedido'}
      subtitle={subtitle}
      onClose={onClose}
      size="lg"
      footer={
        <>
          {acciones}
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      {pedido && (
        <div className="pdm-container">
          <div className="pdm-status-row">
            <Badge tone={estadoTone}>{estadoTexto}</Badge>
            {renderMpBadge(pedido.mpEstado)}
          </div>

          <div className="pdm-cards-grid">
            {cliente && (
              <div className="pdm-card">
                <span className="pdm-card-label">Cliente</span>
                <strong className="pdm-card-primary">
                  {cliente.nombre || 'No especificado'}
                </strong>
                {cliente.email && (
                  <span className="pdm-card-line">{cliente.email}</span>
                )}
              </div>
            )}

            <div className="pdm-card">
              <span className="pdm-card-label">Entrega</span>
              {pedido.direccionEntrega ? (
                <>
                  <strong className="pdm-card-primary">{pedido.direccionEntrega}</strong>
                  {pedido.referenciaEntrega && (
                    <span className="pdm-card-line">Ref.: {pedido.referenciaEntrega}</span>
                  )}
                  {pedido.sede && (
                    <span className="pdm-card-line">Sede: {pedido.sede.nombre}</span>
                  )}
                  <span className="pdm-card-line">
                    Envío: {envioTexto}
                    {pedido.minutosMin != null && pedido.minutosMax != null && (
                      <> · Llega en {pedido.minutosMin}–{pedido.minutosMax} min</>
                    )}
                  </span>
                </>
              ) : (
                <span className="pdm-card-line">Sin datos de entrega</span>
              )}
            </div>

            <div className="pdm-card">
              <span className="pdm-card-label">Pago</span>
              {pedido.pago?.metodo ? (
                <>
                  <strong className="pdm-card-primary">
                    {pedido.pago.metodo.medioPago?.nombreMedio ?? 'Pago'}
                  </strong>
                  {pedido.pago.metodo.datosPago && (
                    <span className="pdm-card-line">{pedido.pago.metodo.datosPago}</span>
                  )}
                </>
              ) : (
                <>
                  <strong className="pdm-card-primary">Mercado Pago</strong>
                  {pedido.mpEstado && (
                    <div className="pdm-card-badges">
                      {renderMpBadge(pedido.mpEstado)}
                    </div>
                  )}
                  {pedido.mpPaymentId && (
                    <span className="pdm-card-line">ID Pago: {pedido.mpPaymentId}</span>
                  )}
                </>
              )}
            </div>

            <div className="pdm-card">
              <span className="pdm-card-label">Estado</span>
              <div className="pdm-card-badges">
                <Badge tone={estadoTone}>{estadoTexto}</Badge>
              </div>
              {pedido.revisadoPor && (
                <span className="pdm-card-line">Revisado por: {pedido.revisadoPor}</span>
              )}
              {pedido.fechaRevision && (
                <span className="pdm-card-line">{formatearFechaHora(pedido.fechaRevision)}</span>
              )}
            </div>
          </div>

          <div className="pdm-section">
            <div className="pdm-section-header">
              <span className="pdm-section-title">
                Productos ({totalUnidades} {totalUnidades === 1 ? 'unidad' : 'unidades'})
              </span>
            </div>

            <div className="pdm-items-list">
              {detalles.map((det) => {
                const nombre =
                  det.varianteProducto?.tipoProducto?.nombreProducto ?? 'Producto'
                const talla = det.varianteProducto?.talla
                const color = det.varianteProducto?.color
                const codigo = det.varianteProducto?.codigoVariante
                const meta = [
                  talla && `Talla ${talla}`,
                  color && `Color ${color}`,
                  codigo && `Cód. ${codigo}`,
                ]
                  .filter(Boolean)
                  .join(' · ')

                return (
                  <div key={det.id} className="pdm-item-row">
                    <div className="pdm-item-info">
                      <strong className="pdm-item-name">{nombre}</strong>
                      {meta && <span className="pdm-item-meta">{meta}</span>}
                    </div>
                    <div className="pdm-item-right">
                      <span className="pdm-item-qty">x {det.productoCantidad}</span>
                      <span className="pdm-item-subtotal">
                        S/ {det.precioTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {pedido.motivoRechazo && (
            <Alert
              type={esCancelado ? 'warning' : 'error'}
              className={`pdm-alert ${esCancelado ? 'pdm-alert-neutral' : ''}`}
            >
              <div className="pdm-alert-content">
                <span className="pdm-alert-title">
                  {esCancelado ? 'Pedido cancelado' : 'Motivo de rechazo'}
                </span>
                <p className="pdm-alert-motivo">{pedido.motivoRechazo}</p>
                {(pedido.revisadoPor || pedido.fechaRevision) && (
                  <span className="pdm-alert-meta">
                    {[
                      pedido.revisadoPor && `Revisado por: ${pedido.revisadoPor}`,
                      pedido.fechaRevision &&
                        `Fecha: ${formatearFechaHora(pedido.fechaRevision)}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>
            </Alert>
          )}

          <div className="pdm-summary-wrap">
            <div className="pdm-summary">
              <div className="pdm-summary-line">
                <span>Subtotal</span>
                <strong>S/ {subtotalProductos.toFixed(2)}</strong>
              </div>
              <div className="pdm-summary-line">
                <span>Envío</span>
                <strong>{envioTexto}</strong>
              </div>
              <div className="pdm-summary-total">
                <span className="pdm-summary-total-label">Total</span>
                <span className="pdm-summary-total-value">
                  S/ {pedido.ventaTotal.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
