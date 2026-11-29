import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Alert, Badge, Button, Card, EmptyState, Loading, PageHeader } from '../components/ui'
import { api, ApiError } from '../lib/api'
import type { Venta } from '../lib/types'

export function PagoResultado() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const externalReference = searchParams.get('external_reference')
  const paymentId = searchParams.get('payment_id') || searchParams.get('collection_id')

  const [cargando, setCargando] = useState(Boolean(externalReference))
  const [error, setError] = useState<string | null>(null)
  const [venta, setVenta] = useState<Venta | null>(null)

  useEffect(() => {
    if (!externalReference) {
      setCargando(false)
      return
    }

    let isMounted = true

    const confirmarPago = async () => {
      try {
        setCargando(true)
        setError(null)
        const endpoint = paymentId
          ? `/orders/${externalReference}/mp-confirmar?paymentId=${encodeURIComponent(paymentId)}`
          : `/orders/${externalReference}/mp-confirmar`

        const data = await api<Venta>(endpoint, { method: 'POST' })
        if (isMounted) {
          setVenta(data)
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof ApiError ? err.message : 'Error inesperado al confirmar el pago.')
        }
      } finally {
        if (isMounted) {
          setCargando(false)
        }
      }
    }

    void confirmarPago()

    return () => {
      isMounted = false
    }
  }, [externalReference, paymentId])

  if (!externalReference) {
    return (
      <div className="cart-page-container">
        <EmptyState
          title="Falta la referencia del pedido"
          description="No se encontró el identificador del pedido para verificar el estado del pago."
          action={
            <Button variant="primary" onClick={() => navigate('/mis-pedidos')}>
              Ir a Mis pedidos
            </Button>
          }
        />
      </div>
    )
  }

  if (cargando) {
    return (
      <div className="cart-page-container">
        <Card className="pago-resultado-card">
          <Loading text="Verificando el estado de tu pago en Mercado Pago..." />
        </Card>
      </div>
    )
  }

  const esAprobado = venta?.aprobado === true
  const esEnProceso =
    !esAprobado && (venta?.mpEstado === 'pending' || venta?.mpEstado === 'in_process')
  const esMontoDistinto = !esAprobado && venta?.mpEstado === 'monto_distinto'
  const esRechazado =
    !esAprobado &&
    !esEnProceso &&
    !esMontoDistinto

  return (
    <div className="cart-page-container">
      <div className="catalog-header">
        <PageHeader
          title="Resultado del pago"
          subtitle="Confirmación de tu compra con Mercado Pago"
        />
      </div>

      {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

      <Card className="pago-resultado-card">
        {esAprobado && (
          <div className="pago-resultado-content">
            <Badge tone="ok">Aprobado</Badge>
            <h2 className="pago-resultado-title">¡Pago aprobado!</h2>
            {venta && (
              <div className="pago-resultado-info">
                <p>
                  Número de pedido: <strong>#{venta.idVenta}</strong>
                </p>
                <p>
                  Total pagado: <strong>S/ {venta.ventaTotal.toFixed(2)}</strong>
                </p>
                {venta.minutosMin != null && venta.minutosMax != null && (
                  <p className="muted">
                    Llega en {venta.minutosMin}–{venta.minutosMax} min
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {esEnProceso && (
          <div className="pago-resultado-content">
            <Badge tone="neutral">En proceso</Badge>
            <h2 className="pago-resultado-title">Tu pago está en proceso</h2>
            <p className="muted">
              Mercado Pago avisará cuando el pago se confirme. Puedes revisar el estado en Mis pedidos.
            </p>
            {venta && (
              <div className="pago-resultado-info">
                <p>
                  Número de pedido: <strong>#{venta.idVenta}</strong>
                </p>
                <p>
                  Total: <strong>S/ {venta.ventaTotal.toFixed(2)}</strong>
                </p>
              </div>
            )}
          </div>
        )}

        {esMontoDistinto && (
          <div className="pago-resultado-content">
            <Badge tone="warning">Revisión requerida</Badge>
            <h2 className="pago-resultado-title">Monto recibido no coincide</h2>
            <p className="muted">
              Recibimos un pago que no coincide con el pedido; lo revisaremos.
            </p>
            {venta && (
              <div className="pago-resultado-info">
                <p>
                  Número de pedido: <strong>#{venta.idVenta}</strong>
                </p>
                <p>
                  Total del pedido: <strong>S/ {venta.ventaTotal.toFixed(2)}</strong>
                </p>
              </div>
            )}
          </div>
        )}

        {esRechazado && (
          <div className="pago-resultado-content">
            <Badge tone="danger">No completado</Badge>
            <h2 className="pago-resultado-title">El pago no se completó</h2>
            <p className="muted">
              No pudimos confirmar tu pago o la operación fue cancelada.
            </p>
            {venta && (
              <div className="pago-resultado-info">
                <p>
                  Número de pedido: <strong>#{venta.idVenta}</strong>
                </p>
                <p>
                  Total: <strong>S/ {venta.ventaTotal.toFixed(2)}</strong>
                </p>
              </div>
            )}
          </div>
        )}

        <div className="pago-resultado-actions">
          {esRechazado && venta?.mpInitPoint && (
            <Button
              variant="primary"
              onClick={() => {
                if (venta.mpInitPoint) {
                  window.location.href = venta.mpInitPoint
                }
              }}
            >
              Intentar de nuevo
            </Button>
          )}
          <Button
            variant={esRechazado && venta?.mpInitPoint ? 'ghost' : 'primary'}
            onClick={() => navigate('/mis-pedidos')}
          >
            Ir a Mis pedidos
          </Button>
        </div>
      </Card>
    </div>
  )
}
