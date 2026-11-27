import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Can } from '../components/Can'
import {
  Alert,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SectionTitle,
  Select,
} from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import type { MedioPago, MetodoPago, Venta } from '../lib/types'

export function Carrito() {
  const { items, quitar, cambiarCantidad, vaciar, total } = useCart()
  const { me } = useAuth()
  const navigate = useNavigate()

  const [metodosUsuario, setMetodosUsuario] = useState<MetodoPago[]>([])
  const [mediosDisponibles, setMediosDisponibles] = useState<MedioPago[]>([])
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<number | null>(null)

  // Formulario nuevo método de pago en Modal
  const [nuevoIdMedio, setNuevoIdMedio] = useState<number | ''>('')
  const [nuevosDatosPago, setNuevosDatosPago] = useState('')
  const [guardandoMetodo, setGuardandoMetodo] = useState(false)
  const [mostrarFormMetodo, setMostrarFormMetodo] = useState(false)

  // ConfirmModal para vaciar carrito
  const [confirmarVaciar, setConfirmarVaciar] = useState(false)

  // ConfirmModal para eliminar método de pago
  const [metodoAEliminar, setMetodoAEliminar] = useState<number | null>(null)
  const [eliminandoMetodo, setEliminandoMetodo] = useState(false)

  // Estado de confirmación de pedido
  const [confirmando, setConfirmando] = useState(false)
  const [pedidoExitoso, setPedidoExitoso] = useState<Venta | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Cargar métodos y medios de pago si el usuario está autenticado
  useEffect(() => {
    if (!me) return

    const cargarPagos = async () => {
      try {
        const [metodos, medios] = await Promise.all([
          api<MetodoPago[]>('/metodo-pago'),
          api<MedioPago[]>('/metodo-pago/medios'),
        ])
        setMetodosUsuario(metodos)
        setMediosDisponibles(medios)
        if (metodos.length > 0) {
          setMetodoSeleccionado(metodos[0].id)
        }
        if (medios.length > 0) {
          setNuevoIdMedio(medios[0].id)
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar métodos de pago')
      }
    }

    cargarPagos()
  }, [me])

  const handleCrearMetodo = async (e: FormEvent) => {
    e.preventDefault()
    if (!nuevoIdMedio || !nuevosDatosPago.trim()) return

    try {
      setGuardandoMetodo(true)
      setError(null)
      const nuevo = await api<MetodoPago>('/metodo-pago', {
        method: 'POST',
        body: JSON.stringify({
          idMedio: Number(nuevoIdMedio),
          datosPago: nuevosDatosPago.trim(),
        }),
      })

      const actualizados = [...metodosUsuario, nuevo]
      setMetodosUsuario(actualizados)
      setMetodoSeleccionado(nuevo.id)
      setNuevosDatosPago('')
      setMostrarFormMetodo(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al guardar el método de pago')
    } finally {
      setGuardandoMetodo(false)
    }
  }

  const handleEliminarMetodo = async () => {
    if (!metodoAEliminar) return

    try {
      setEliminandoMetodo(true)
      setError(null)
      await api(`/metodo-pago/${metodoAEliminar}`, {
        method: 'DELETE',
      })

      const actualizados = metodosUsuario.filter((m) => m.id !== metodoAEliminar)
      setMetodosUsuario(actualizados)
      if (metodoSeleccionado === metodoAEliminar) {
        setMetodoSeleccionado(null)
      }
      setMetodoAEliminar(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al eliminar el método de pago')
      setMetodoAEliminar(null)
    } finally {
      setEliminandoMetodo(false)
    }
  }

  const handleConfirmarPedido = async () => {
    if (!metodoSeleccionado) {
      setError('Debes seleccionar un método de pago para confirmar tu compra.')
      return
    }

    try {
      setConfirmando(true)
      setError(null)
      const venta = await api<Venta>('/orders/crear-pedido', {
        method: 'POST',
        body: JSON.stringify({
          metodoSeleccionado,
          items: items.map((i) => ({
            codigoVariante: i.variante.codigoVariante,
            cantidadVariante: i.cantidad,
          })),
        }),
      })

      vaciar()
      setPedidoExitoso(venta)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al confirmar el pedido')
    } finally {
      setConfirmando(false)
    }
  }

  if (pedidoExitoso) {
    return (
      <Card className="order-success-card">
        <Alert type="ok">
          <span className="order-success-title">¡Pedido confirmado con éxito!</span>
          <p className="mt-2">
            El código de tu compra es: <strong>#{pedidoExitoso.idVenta}</strong>
          </p>
          <p className="mt-2">
            Total pagado: <strong>S/ {pedidoExitoso.ventaTotal.toFixed(2)}</strong>
          </p>
        </Alert>

        <p className="muted my-8">
          Puedes revisar los detalles y el estado de tu compra en tu historial de pedidos.
        </p>

        <div className="order-success-actions">
          <Button variant="primary" onClick={() => navigate('/mis-pedidos')}>
            Ver mis pedidos
          </Button>
          <Button variant="ghost" onClick={() => navigate('/')}>
            Seguir explorando
          </Button>
        </div>
      </Card>
    )
  }

  if (items.length === 0) {
    return (
      <Card className="cart-empty-card">
        <EmptyState
          title="Tu carrito está vacío"
          description="Descubre nuestras últimas piezas y agrégalas a tu selección."
          action={
            <Button variant="primary" onClick={() => navigate('/')}>
              Ir al catálogo
            </Button>
          }
        />
      </Card>
    )
  }

  return (
    <div>
      <PageHeader
        title="Bolsa de compra"
        subtitle="Revisa tus artículos antes de completar la orden"
      />

      {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

      <div className="cart-layout">
        {/* Lista de productos */}
        <Card padded={false}>
          <div className="cart-items-list">
            {items.map(({ variante, cantidad }) => {
              const foto = variante.foto1
              return (
                <div key={variante.codigoVariante} className="cart-item">
                  {foto ? (
                    <img
                      src={foto}
                      alt={variante.tipoProducto?.nombreProducto}
                      className="cart-item-thumb"
                    />
                  ) : (
                    <div className="cart-item-thumb product-placeholder">
                      <span>Prenda</span>
                    </div>
                  )}

                  <div className="cart-item-info">
                    <h3 className="product-title">{variante.tipoProducto?.nombreProducto}</h3>
                    <p className="muted">
                      Talla: <strong>{variante.talla}</strong> · Color: <strong>{variante.color}</strong>
                    </p>
                    <p className="muted">Precio unitario: S/ {variante.precio.toFixed(2)}</p>

                    <div className="cart-item-actions mt-2">
                      <div className="quantity-control">
                        <button
                          type="button"
                          className="quantity-btn"
                          onClick={() => cambiarCantidad(variante.codigoVariante, cantidad - 1)}
                        >
                          -
                        </button>
                        <span className="quantity-display">{cantidad}</span>
                        <button
                          type="button"
                          className="quantity-btn"
                          disabled={cantidad >= variante.stock}
                          onClick={() => cambiarCantidad(variante.codigoVariante, cantidad + 1)}
                        >
                          +
                        </button>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => quitar(variante.codigoVariante)}
                      >
                        Quitar
                      </Button>
                    </div>

                    {cantidad >= variante.stock && (
                      <p className="cart-stock-warning mt-2">
                        Alcanzaste el límite de stock disponible ({variante.stock})
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="price">S/ {(variante.precio * cantidad).toFixed(2)}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="cart-vaciar-wrapper">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmarVaciar(true)}
            >
              Vaciar carrito
            </Button>
          </div>
        </Card>

        {/* Resumen del pedido y pago */}
        <div>
          <Card title="Resumen">
            <div className="cart-summary-row">
              <span>Total a pagar:</span>
              <span className="price">S/ {total.toFixed(2)}</span>
            </div>

            {!me ? (
              <div className="mt-4">
                <p className="muted mb-4">
                  Para poder registrar y confirmar tu pedido, inicia sesión con tu cuenta.
                </p>
                <Button
                  variant="primary"
                  block
                  onClick={() => navigate('/login')}
                >
                  Iniciar sesión para comprar
                </Button>
                <div className="mt-2 text-center">
                  <Link to="/registro" className="muted cart-auth-link">
                    ¿No tienes cuenta? Regístrate
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <SectionTitle title="Método de pago" />

                {metodosUsuario.length > 0 ? (
                  <div className="mt-2 mb-4 form-group">
                    {metodosUsuario.map((m) => (
                      <div
                        key={m.id}
                        className={`payment-method-option ${
                          metodoSeleccionado === m.id ? 'payment-method-option-active' : ''
                        }`}
                      >
                        <label className="payment-method-label">
                          <input
                            type="radio"
                            name="metodoPago"
                            value={m.id}
                            checked={metodoSeleccionado === m.id}
                            onChange={() => setMetodoSeleccionado(m.id)}
                          />
                          <span>
                            <strong>{m.medioPago?.nombreMedio}</strong>: {m.datosPago}
                          </span>
                        </label>
                        <Can permiso="METODO_PAGO_GESTIONAR">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setMetodoAEliminar(m.id)}
                          >
                            Eliminar
                          </Button>
                        </Can>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted my-2">No tienes métodos de pago registrados.</p>
                )}

                {/* Formulario para agregar método de pago en Modal */}
                <Can permiso="METODO_PAGO_GESTIONAR">
                  <div className="mb-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      block
                      onClick={() => setMostrarFormMetodo(true)}
                    >
                      + Agregar nuevo método de pago
                    </Button>
                  </div>
                </Can>

                <Can
                  permiso="PEDIDO_CREAR"
                  fallback={
                    <p className="muted mt-4">Tu cuenta no cuenta con permiso para crear pedidos.</p>
                  }
                >
                  <Button
                    variant="primary"
                    block
                    className="mt-4"
                    onClick={handleConfirmarPedido}
                    loading={confirmando}
                    disabled={!metodoSeleccionado || items.length === 0}
                  >
                    Confirmar pedido
                  </Button>
                </Can>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ConfirmModal para vaciar carrito */}
      <ConfirmModal
        open={confirmarVaciar}
        title="Vaciar carrito"
        message="¿Estás seguro de que deseas vaciar todos los artículos de tu carrito?"
        confirmText="Vaciar"
        danger
        onConfirm={() => {
          vaciar()
          setConfirmarVaciar(false)
        }}
        onClose={() => setConfirmarVaciar(false)}
      />

      {/* ConfirmModal para eliminar método de pago */}
      <ConfirmModal
        open={metodoAEliminar !== null}
        title="Eliminar método de pago"
        message="¿Estás seguro de que deseas eliminar este método de pago?"
        confirmText="Eliminar"
        danger
        loading={eliminandoMetodo}
        onConfirm={handleEliminarMetodo}
        onClose={() => setMetodoAEliminar(null)}
      />

      {/* Modal para nuevo método de pago */}
      <Modal
        open={mostrarFormMetodo}
        title="Nuevo método de pago"
        subtitle="Ingresa la información del método de pago que deseas registrar"
        onClose={() => setMostrarFormMetodo(false)}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setMostrarFormMetodo(false)}
              disabled={guardandoMetodo}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="form-nuevo-metodo"
              variant="primary"
              loading={guardandoMetodo}
            >
              Guardar
            </Button>
          </>
        }
      >
        <form id="form-nuevo-metodo" onSubmit={handleCrearMetodo} className="form-group">
          <Select
            id="nuevoIdMedio"
            label="Medio de pago"
            value={nuevoIdMedio}
            onChange={(e) => setNuevoIdMedio(Number(e.target.value))}
            options={mediosDisponibles.map((m) => ({
              value: m.id,
              label: m.nombreMedio,
            }))}
            required
          />

          <Input
            id="nuevosDatosPago"
            label="Datos de pago (ej. número / referencia)"
            type="text"
            placeholder="Ej. 4557 **** **** 1234"
            value={nuevosDatosPago}
            onChange={(e) => setNuevosDatosPago(e.target.value)}
            required
          />
        </form>
      </Modal>
    </div>
  )
}
