import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, Badge, Button, Card, EmptyState, Loading, PageHeader } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Venta } from '../lib/types'
import './admin/admin.css'

export function MisPedidos() {
  const { me, puede } = useAuth()
  const navigate = useNavigate()
  const [pedidos, setPedidos] = useState<Venta[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!me || !puede('PEDIDO_VER')) {
      setCargando(false)
      return
    }

    const cargarPedidos = async () => {
      try {
        const data = await api<Venta[]>('/orders/mis-pedidos')
        setPedidos(data)
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Error inesperado')
      } finally {
        setCargando(false)
      }
    }

    cargarPedidos()
  }, [me, puede])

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
        <p className="muted">Tu rol no cuenta con permiso para gestionar pedidos.</p>
      </Card>
    )
  }

  return (
    <div>
      <div className="catalog-header">
        <PageHeader
          title="Mis pedidos"
          subtitle="Historial y detalle de compras realizadas"
        />
      </div>

      {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

      {cargando ? (
        <Loading text="Cargando tus pedidos..." />
      ) : pedidos.length === 0 ? (
        <EmptyState
          title="Aún no has realizado ningún pedido"
          description="Aún no has realizado ningún pedido en la tienda."
          action={
            <Button variant="primary" onClick={() => navigate('/')}>
              Ir al catálogo
            </Button>
          }
        />
      ) : (
        <Card padded={false} className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Fecha</th>
                <th>Entrega</th>
                <th>Método de pago</th>
                <th>Estado</th>
                <th>Artículos</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((pedido) => (
                <tr key={pedido.idVenta}>
                  <td>
                    <strong>#{pedido.idVenta}</strong>
                  </td>
                  <td>
                    {pedido.fechaCreacion
                      ? new Date(pedido.fechaCreacion).toLocaleDateString('es-PE', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '-'}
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
                    {pedido.pago?.metodo ? (
                      <>
                        {pedido.pago.metodo.medioPago?.nombreMedio ?? 'Pago'}{' '}
                        <span className="muted">({pedido.pago.metodo.datosPago})</span>
                      </>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
                        <span>Mercado Pago</span>
                        {pedido.aprobado === null && pedido.mpInitPoint && pedido.mpEstado !== 'approved' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              if (pedido.mpInitPoint) {
                                window.location.href = pedido.mpInitPoint
                              }
                            }}
                          >
                            Pagar ahora
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    <Badge
                      tone={
                        pedido.aprobado === true
                          ? 'ok'
                          : pedido.aprobado === false
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {pedido.aprobado === true
                        ? 'Aprobado'
                        : pedido.aprobado === false
                        ? 'Rechazado'
                        : 'Pendiente'}
                    </Badge>
                    {pedido.aprobado === false && pedido.motivoRechazo && (
                      <div className="order-reject-reason">
                        Motivo: {pedido.motivoRechazo}
                      </div>
                    )}
                    {pedido.aprobado === null && (
                      <div className="order-pending-note">
                        En revisión
                      </div>
                    )}
                  </td>
                  <td>
                    <ul className="order-items-list">
                      {pedido.detalleVentas?.map((det) => (
                        <li key={det.id}>
                          {det.productoCantidad}x{' '}
                          {det.varianteProducto?.tipoProducto?.nombreProducto ?? 'Producto'} (
                          {det.varianteProducto?.talla} / {det.varianteProducto?.color})
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="text-right">
                    <span className="price">S/ {pedido.ventaTotal.toFixed(2)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
