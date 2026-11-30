import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Can } from '../components/Can'
import { MpCardBrick } from '../components/MpCardBrick'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  Input,
  Select,
} from '../components/ui'
import { MapaPin } from '../components/ui/MapaPin'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import type { CotizacionEnvio, Direccion, MedioPago, MetodoPago, Venta } from '../lib/types'
import './Carrito.css'

export function Carrito() {
  const { items, quitar, cambiarCantidad, vaciar, total } = useCart()
  const { me } = useAuth()
  const navigate = useNavigate()

  // Direcciones y entrega
  const [direcciones, setDirecciones] = useState<Direccion[]>([])
  const [direccionSeleccionada, setDireccionSeleccionada] = useState<number | null>(null)
  const [direccionAEliminar, setDireccionAEliminar] = useState<number | null>(null)
  const [eliminandoDireccion, setEliminandoDireccion] = useState(false)

  // Formulario nueva dirección
  const [mostrarFormDireccion, setMostrarFormDireccion] = useState(false)
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('')
  const [nuevaDireccion, setNuevaDireccion] = useState('')
  const [nuevoDistrito, setNuevoDistrito] = useState('')
  const [nuevaReferencia, setNuevaReferencia] = useState('')
  const [nuevaLat, setNuevaLat] = useState<number | null>(null)
  const [nuevaLng, setNuevaLng] = useState<number | null>(null)
  const [guardandoDireccion, setGuardandoDireccion] = useState(false)

  // Cotización de envío
  const [cotizacion, setCotizacion] = useState<CotizacionEnvio | null>(null)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)

  // Métodos de pago
  const [metodosUsuario, setMetodosUsuario] = useState<MetodoPago[]>([])
  const [mediosDisponibles, setMediosDisponibles] = useState<MedioPago[]>([])
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<number | null>(null)
  const [modoPago, setModoPago] = useState<'tarjeta' | 'mp' | 'guardado'>('tarjeta')

  // Formulario nuevo método de pago inline dentro del resumen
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

  const totalPrendas = items.reduce((acc, i) => acc + i.cantidad, 0)
  const pasoActual = pedidoExitoso
    ? 4
    : direccionSeleccionada && !errorEnvio && cotizacion
    ? 3
    : items.length > 0
    ? 2
    : 1

  // Cargar métodos, medios y direcciones si el usuario está autenticado
  useEffect(() => {
    if (!me) return

    const cargarDatos = async () => {
      try {
        const [metodos, medios, dirs] = await Promise.all([
          api<MetodoPago[]>('/metodo-pago'),
          api<MedioPago[]>('/metodo-pago/medios'),
          api<Direccion[]>('/direcciones'),
        ])
        setMetodosUsuario(metodos)
        setMediosDisponibles(medios)
        setDirecciones(dirs)
        if (metodos.length > 0) {
          setMetodoSeleccionado(metodos[0].id)
        }
        if (medios.length > 0) {
          setNuevoIdMedio(medios[0].id)
        }
        if (dirs.length > 0) {
          setDireccionSeleccionada(dirs[0].id)
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar datos de pago y entrega')
      }
    }

    cargarDatos()
  }, [me])

  // Al elegir dirección o cambiar el subtotal: GET /direcciones/{id}/envio?subtotal=
  useEffect(() => {
    if (!me || !direccionSeleccionada || total <= 0) {
      setCotizacion(null)
      setErrorEnvio(null)
      return
    }

    let cancelado = false
    const cotizar = async () => {
      try {
        setErrorEnvio(null)
        const res = await api<CotizacionEnvio>(
          `/direcciones/${direccionSeleccionada}/envio?subtotal=${total.toFixed(2)}`
        )
        if (!cancelado) {
          setCotizacion(res)
        }
      } catch (err) {
        if (!cancelado) {
          setCotizacion(null)
          setErrorEnvio(err instanceof ApiError ? err.message : 'Error al calcular el envío')
        }
      }
    }

    cotizar()
    return () => {
      cancelado = true
    }
  }, [me, direccionSeleccionada, total])

  const limpiarFormDireccion = () => {
    setNuevaEtiqueta('')
    setNuevaDireccion('')
    setNuevoDistrito('')
    setNuevaReferencia('')
    setNuevaLat(null)
    setNuevaLng(null)
  }

  const handleCrearDireccion = async (e: FormEvent) => {
    e.preventDefault()
    if (!nuevaEtiqueta.trim() || !nuevaDireccion.trim()) return
    if (nuevaLat == null || nuevaLng == null) {
      setError('Marca la ubicación en el mapa')
      return
    }

    try {
      setGuardandoDireccion(true)
      setError(null)
      const nueva = await api<Direccion>('/direcciones', {
        method: 'POST',
        body: JSON.stringify({
          etiqueta: nuevaEtiqueta.trim(),
          direccion: nuevaDireccion.trim(),
          distrito: nuevoDistrito.trim() || null,
          referencia: nuevaReferencia.trim() || null,
          latitud: nuevaLat,
          longitud: nuevaLng,
        }),
      })

      const actualizadas = [...direcciones, nueva]
      setDirecciones(actualizadas)
      setDireccionSeleccionada(nueva.id)
      limpiarFormDireccion()
      setMostrarFormDireccion(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al guardar la dirección')
    } finally {
      setGuardandoDireccion(false)
    }
  }

  const handleEliminarDireccion = async () => {
    if (!direccionAEliminar) return

    try {
      setEliminandoDireccion(true)
      setError(null)
      await api(`/direcciones/${direccionAEliminar}`, {
        method: 'DELETE',
      })

      const actualizadas = direcciones.filter((d) => d.id !== direccionAEliminar)
      setDirecciones(actualizadas)
      if (direccionSeleccionada === direccionAEliminar) {
        setDireccionSeleccionada(actualizadas.length > 0 ? actualizadas[0].id : null)
      }
      setDireccionAEliminar(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al eliminar la dirección')
      setDireccionAEliminar(null)
    } finally {
      setEliminandoDireccion(false)
    }
  }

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
      setModoPago('guardado')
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
        if (actualizados.length > 0) {
          setMetodoSeleccionado(actualizados[0].id)
        } else {
          setMetodoSeleccionado(null)
          setModoPago('tarjeta')
        }
      }
      setMetodoAEliminar(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado al eliminar el método de pago')
      setMetodoAEliminar(null)
    } finally {
      setEliminandoMetodo(false)
    }
  }

  const pagarConTarjeta = async (cardData: unknown) => {
    if (!direccionSeleccionada) {
      setError('Debes seleccionar una dirección de entrega.')
      throw new Error('Debes seleccionar una dirección de entrega.')
    }

    try {
      setError(null)
      const venta = await api<Venta>('/orders/pagar-tarjeta', {
        method: 'POST',
        body: JSON.stringify({
          direccionId: direccionSeleccionada,
          items: items.map((i) => ({
            codigoVariante: i.variante.codigoVariante,
            cantidadVariante: i.cantidad,
          })),
          tarjeta: cardData,
        }),
      })

      vaciar()
      const paymentParam = venta.mpPaymentId ? `&payment_id=${encodeURIComponent(venta.mpPaymentId)}` : ''
      navigate(`/pago/resultado?external_reference=${encodeURIComponent(venta.idVenta)}${paymentParam}`)
    } catch (err) {
      const mensaje = err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Error al procesar el pago con tarjeta'
      setError(mensaje)
      window.scrollTo({ top: 0, behavior: 'smooth' }) // el Alert está arriba; el botón Pagar queda al fondo
      throw err
    }
  }

  const handleConfirmarPedido = async () => {
    if (!direccionSeleccionada) {
      setError('Debes seleccionar una dirección de entrega.')
      return
    }
    if (modoPago === 'guardado' && !metodoSeleccionado) {
      setError('Debes seleccionar un método de pago para confirmar tu compra.')
      return
    }

    try {
      setConfirmando(true)
      setError(null)

      if (modoPago === 'mp') {
        const venta = await api<Venta>('/orders/pagar-mp', {
          method: 'POST',
          body: JSON.stringify({
            direccionId: direccionSeleccionada,
            items: items.map((i) => ({
              codigoVariante: i.variante.codigoVariante,
              cantidadVariante: i.cantidad,
            })),
          }),
        })

        vaciar()
        if (venta.mpInitPoint) {
          window.location.href = venta.mpInitPoint
        } else {
          setError('No se pudo obtener el enlace de pago de Mercado Pago.')
        }
        return
      }

      const venta = await api<Venta>('/orders/crear-pedido', {
        method: 'POST',
        body: JSON.stringify({
          metodoSeleccionado,
          direccionId: direccionSeleccionada,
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

  const costoEnvio = cotizacion?.costoEnvio ?? 0
  const totalConEnvio = total + costoEnvio
  const puedeCotizarOConfirmar = Boolean(
    me &&
    direccionSeleccionada &&
    cotizacion &&
    !errorEnvio &&
    items.length > 0
  )
  const puedeConfirmar = Boolean(
    puedeCotizarOConfirmar &&
    (modoPago === 'tarjeta' || modoPago === 'mp' || (modoPago === 'guardado' && metodoSeleccionado))
  )

  // Confirmación exitosa
  if (pedidoExitoso) {
    return (
      <div className="cart-page-container">
        {/* Indicador de pasos: 1 Bolsa · 2 Entrega · 3 Pago · 4 Confirmación */}
        <nav className="cart-steps" aria-label="Progreso de compra">
          <span className="cart-step cart-step-done">1 Bolsa</span>
          <span className="cart-step-sep">·</span>
          <span className="cart-step cart-step-done">2 Entrega</span>
          <span className="cart-step-sep">·</span>
          <span className="cart-step cart-step-done">3 Pago</span>
          <span className="cart-step-sep">·</span>
          <span className="cart-step cart-step-active">4 Confirmación</span>
        </nav>

        <Card className="order-success-card">
          <Alert type="ok">
            <span className="order-success-title">¡Pedido confirmado con éxito!</span>
            <p className="mt-2">
              El código de tu compra es: <strong>#{pedidoExitoso.idVenta}</strong>
            </p>
            <p className="mt-2">
              Total pagado: <strong>S/ {pedidoExitoso.ventaTotal.toFixed(2)}</strong>
            </p>
            {pedidoExitoso.direccionEntrega && (
              <p className="mt-2">
                Dirección de entrega: <strong>{pedidoExitoso.direccionEntrega}</strong>
                {pedidoExitoso.sede && <> · Enviado desde <strong>{pedidoExitoso.sede.nombre}</strong></>}
              </p>
            )}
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
      </div>
    )
  }

  // Carrito vacío
  if (items.length === 0) {
    return (
      <div className="cart-page-container">
        {/* Encabezado */}
        <div className="cart-header-row">
          <div className="cart-header-title-group">
            <h1 className="cart-title">Tu bolsa</h1>
            <Badge tone="neutral">0 prendas</Badge>
          </div>
          <Link to="/" className="cart-back-link">
            ← Seguir comprando
          </Link>
        </div>

        {/* Indicador de pasos */}
        <nav className="cart-steps" aria-label="Progreso de compra">
          <span className="cart-step cart-step-active">1 Bolsa</span>
          <span className="cart-step-sep">·</span>
          <span className="cart-step">2 Entrega</span>
          <span className="cart-step-sep">·</span>
          <span className="cart-step">3 Pago</span>
          <span className="cart-step-sep">·</span>
          <span className="cart-step">4 Confirmación</span>
        </nav>

        <Card className="cart-empty-card">
          <EmptyState
            title="Tu bolsa está vacía"
            description="Descubre nuestras últimas piezas y agrégalas a tu selección."
            action={
              <Button variant="primary" onClick={() => navigate('/')}>
                Ver catálogo
              </Button>
            }
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="cart-page-container">
      {/* 1) Encabezado 'Tu bolsa' con el número de prendas y enlace '← Seguir comprando' */}
      <div className="cart-header-row">
        <div className="cart-header-title-group">
          <h1 className="cart-title">Tu bolsa</h1>
          <Badge tone="neutral">
            {totalPrendas} {totalPrendas === 1 ? 'prenda' : 'prendas'}
          </Badge>
        </div>
        <Link to="/" className="cart-back-link">
          ← Seguir comprando
        </Link>
      </div>

      {/* 2) Indicador de pasos arriba: 1 Bolsa · 2 Entrega · 3 Pago · 4 Confirmación */}
      <nav className="cart-steps" aria-label="Progreso de compra">
        <span className={`cart-step ${pasoActual > 1 ? 'cart-step-done' : 'cart-step-active'}`}>
          1 Bolsa
        </span>
        <span className="cart-step-sep">·</span>
        <span className={`cart-step ${pasoActual > 2 ? 'cart-step-done' : pasoActual === 2 ? 'cart-step-active' : ''}`}>
          2 Entrega
        </span>
        <span className="cart-step-sep">·</span>
        <span className={`cart-step ${pasoActual > 3 ? 'cart-step-done' : pasoActual === 3 ? 'cart-step-active' : ''}`}>
          3 Pago
        </span>
        <span className="cart-step-sep">·</span>
        <span className={`cart-step ${pasoActual === 4 ? 'cart-step-active' : ''}`}>
          4 Confirmación
        </span>
      </nav>

      {error && (
        <Alert type="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <div className="cart-grid">
        {/* Columna Izquierda: Resumen del pedido (ítems compactos + totales) */}
        <Card padded={false} className="cart-left-card">
          <div className="cart-card-header">
            <h2 className="cart-card-title">Resumen del pedido</h2>
            <span className="cart-card-count muted">
              {totalPrendas} {totalPrendas === 1 ? 'producto' : 'productos'}
            </span>
          </div>

          <div className="cart-items-list">
            {items.map(({ variante, cantidad }) => {
              const foto = variante.foto1
              return (
                <div key={variante.codigoVariante} className="cart-compact-item">
                  {foto ? (
                    <img
                      src={foto}
                      alt={variante.tipoProducto?.nombreProducto}
                      className="cart-compact-img"
                    />
                  ) : (
                    <div className="cart-compact-img cart-compact-placeholder">
                      <span>Prenda</span>
                    </div>
                  )}

                  <div className="cart-compact-info">
                    <h3 className="cart-compact-name">
                      {variante.tipoProducto?.nombreProducto}
                    </h3>
                    <p className="cart-compact-meta muted">
                      Talla: {variante.talla} · Color: {variante.color} · S/ {variante.precio.toFixed(2)} c/u
                    </p>

                    <div className="cart-compact-qty-group">
                      <button
                        type="button"
                        className="cart-compact-qty-btn"
                        aria-label="Disminuir cantidad"
                        onClick={() => cambiarCantidad(variante.codigoVariante, cantidad - 1)}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="cart-compact-qty-val">{cantidad}</span>
                      <button
                        type="button"
                        className="cart-compact-qty-btn"
                        aria-label="Aumentar cantidad"
                        disabled={cantidad >= variante.stock}
                        onClick={() => cambiarCantidad(variante.codigoVariante, cantidad + 1)}
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    {cantidad >= variante.stock && (
                      <p className="cart-stock-warning">
                        Límite de stock alcanzado ({variante.stock})
                      </p>
                    )}
                  </div>

                  <div className="cart-compact-right">
                    <span className="price cart-compact-subtotal">
                      S/ {(variante.precio * cantidad).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      className="cart-compact-del-btn"
                      aria-label={`Quitar ${variante.tipoProducto?.nombreProducto ?? 'producto'} de la bolsa`}
                      onClick={() => quitar(variante.codigoVariante)}
                      title="Quitar"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="cart-financial-summary">
            <div className="cart-summary-line">
              <span className="muted">Subtotal ({totalPrendas} {totalPrendas === 1 ? 'prenda' : 'prendas'})</span>
              <strong>S/ {total.toFixed(2)}</strong>
            </div>
            <div className="cart-summary-line">
              <span className="muted">Envío</span>
              <strong>
                {cotizacion
                  ? cotizacion.costoEnvio === 0
                    ? 'Gratis'
                    : `S/ ${cotizacion.costoEnvio.toFixed(2)}`
                  : errorEnvio
                  ? 'No disponible'
                  : 'Por calcular'}
              </strong>
            </div>

            {cotizacion && (
              <div className="cart-delivery-info-note">
                Sale de <em>{cotizacion.sede.nombre}</em> · {cotizacion.distanciaKm} km · Llega en {cotizacion.minutosMin}–{cotizacion.minutosMax} min
              </div>
            )}

            <div className="cart-free-shipping-tag">
              {total < 199
                ? `Te faltan S/ ${(199 - total).toFixed(2)} para envío gratis`
                : '¡Envío gratis aplicado!'}
            </div>

            <div className="cart-summary-line cart-total-row">
              <span className="cart-total-label">Total</span>
              <span className="price cart-total-val">S/ {totalConEnvio.toFixed(2)}</span>
            </div>

            <div className="cart-vaciar-row">
              <button
                type="button"
                className="cart-vaciar-link"
                onClick={() => setConfirmarVaciar(true)}
              >
                Vaciar carrito
              </button>
            </div>
          </div>
        </Card>

        {/* Columna Derecha: Datos de pago (Entrega + Método de pago + Botón) */}
        <Card padded={false} className="cart-right-card">
          <div className="cart-card-header">
            <h2 className="cart-card-title">Datos de pago</h2>
          </div>

          <div className="cart-right-content">
            {/* 1. Entrega */}
            <div className="cart-section-block">
              <h3 className="cart-section-title">Entrega</h3>

              {errorEnvio && (
                <div className="mb-3">
                  <Alert type="error">{errorEnvio}</Alert>
                </div>
              )}

              {!me ? (
                <div className="cart-auth-box">
                  <p className="muted mb-3">
                    Para registrar tu dirección y confirmar tu pedido, inicia sesión con tu cuenta.
                  </p>
                  <Button variant="primary" block onClick={() => navigate('/login')}>
                    Iniciar sesión para comprar
                  </Button>
                  <div className="mt-2 text-center">
                    <Link to="/registro" className="muted cart-auth-link">
                      ¿No tienes cuenta? Regístrate
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {direcciones.length > 0 ? (
                    <div
                      className="cart-addresses-list"
                      role="radiogroup"
                      aria-label="Selecciona una dirección de entrega"
                    >
                      {direcciones.map((d) => {
                        const checked = direccionSeleccionada === d.id
                        return (
                          <div
                            key={d.id}
                            role="radio"
                            aria-checked={checked}
                            tabIndex={0}
                            className={`cart-address-card ${checked ? 'is-selected' : ''}`}
                            onClick={() => setDireccionSeleccionada(d.id)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault()
                                setDireccionSeleccionada(d.id)
                              }
                            }}
                          >
                            <div className="cart-address-indicator">
                              <span className={`cart-radio-dot ${checked ? 'is-checked' : ''}`} />
                            </div>
                            <div className="cart-address-body">
                              <strong className="cart-address-title">{d.etiqueta}</strong>
                              <span className="cart-address-desc muted">
                                {d.direccion}{d.distrito ? `, ${d.distrito}` : ''}
                              </span>
                              {d.referencia && (
                                <span className="cart-address-ref muted">Ref: {d.referencia}</span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="cart-address-del-btn"
                              aria-label={`Eliminar dirección ${d.etiqueta}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                setDireccionAEliminar(d.id)
                              }}
                              title="Eliminar dirección"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="muted my-2">No tienes direcciones registradas.</p>
                  )}

                  {!mostrarFormDireccion ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      block
                      className="mt-3"
                      onClick={() => setMostrarFormDireccion(true)}
                    >
                      + Agregar dirección
                    </Button>
                  ) : (
                    <div className="cart-inline-form-box mt-3">
                      <div className="cart-inline-form-header">
                        <span className="cart-inline-form-title">Nueva dirección de entrega</span>
                        <button
                          type="button"
                          className="cart-inline-close-btn"
                          onClick={() => {
                            setMostrarFormDireccion(false)
                            limpiarFormDireccion()
                          }}
                          aria-label="Cerrar formulario"
                        >
                          ×
                        </button>
                      </div>

                      <form onSubmit={handleCrearDireccion} className="cart-inline-form">
                        <Input
                          id="nuevaEtiqueta"
                          label="Etiqueta"
                          placeholder="Casa, Trabajo…"
                          value={nuevaEtiqueta}
                          onChange={(e) => setNuevaEtiqueta(e.target.value)}
                          required
                        />
                        <Input
                          id="nuevaDireccion"
                          label="Dirección"
                          placeholder="Av. Larco 123"
                          value={nuevaDireccion}
                          onChange={(e) => setNuevaDireccion(e.target.value)}
                          required
                        />
                        <Input
                          id="nuevoDistrito"
                          label="Distrito"
                          placeholder="Miraflores"
                          value={nuevoDistrito}
                          onChange={(e) => setNuevoDistrito(e.target.value)}
                        />
                        <Input
                          id="nuevaReferencia"
                          label="Referencia"
                          placeholder="Frente al parque, portón negro…"
                          value={nuevaReferencia}
                          onChange={(e) => setNuevaReferencia(e.target.value)}
                        />

                        <div className="cart-map-field">
                          <label className="ui-label" style={{ display: 'block', marginBottom: '0.25rem' }}>
                            Ubicación en el mapa <span style={{ color: 'var(--danger)' }}>*</span>
                          </label>
                          <div className="cart-mapa-pin-wrapper">
                            <MapaPin
                              lat={nuevaLat}
                              lng={nuevaLng}
                              onChange={(la, lo) => {
                                setNuevaLat(la)
                                setNuevaLng(lo)
                              }}
                              alto={200}
                            />
                          </div>
                          {nuevaLat != null && nuevaLng != null ? (
                            <span className="muted" style={{ fontSize: '0.75rem' }}>
                              Punto marcado: {nuevaLat.toFixed(4)}, {nuevaLng.toFixed(4)}
                            </span>
                          ) : (
                            <span className="muted" style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>
                              Haz clic en el mapa para marcar el punto de entrega
                            </span>
                          )}
                        </div>

                        <div className="cart-inline-actions">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setMostrarFormDireccion(false)
                              limpiarFormDireccion()
                            }}
                            disabled={guardandoDireccion}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            loading={guardandoDireccion}
                            disabled={!nuevaEtiqueta.trim() || !nuevaDireccion.trim() || nuevaLat == null || nuevaLng == null}
                          >
                            Guardar
                          </Button>
                        </div>
                      </form>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 2. Método de pago */}
            <div className="cart-section-block">
              <h3 className="cart-section-title">Método de pago</h3>

              {!me ? (
                <>
                  <Alert type="warning" className="cart-demo-alert">
                    <div className="cart-demo-alert-body">
                      <strong>Modo demo — Tarjetas de prueba (no se cobra dinero real):</strong>
                      <span>
                        Mastercard <code>5031 7557 3453 0604</code> · Visa <code>4009 1753 3280 6176</code>
                      </span>
                      <span>
                        Exp. <code>11/30</code> · CVV <code>123</code> · Titular <code>APRO</code>
                      </span>
                    </div>
                  </Alert>
                  <div className="cart-auth-box">
                    <p className="muted mb-3">
                      Para registrar y confirmar tu pedido, inicia sesión con tu cuenta.
                    </p>
                    <Button variant="primary" block onClick={() => navigate('/login')}>
                      Iniciar sesión para comprar
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="cart-payment-grid"
                    role="radiogroup"
                    aria-label="Selecciona un método de pago"
                  >
                    {/* Tarjeta crédito/débito */}
                    <div
                      role="radio"
                      aria-checked={modoPago === 'tarjeta'}
                      tabIndex={0}
                      className={`cart-payment-card ${modoPago === 'tarjeta' ? 'is-selected' : ''}`}
                      onClick={() => setModoPago('tarjeta')}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault()
                          setModoPago('tarjeta')
                        }
                      }}
                    >
                      <div className="cart-payment-card-radio" />
                      <span className="cart-payment-card-title">Tarjeta</span>
                      <span className="cart-payment-card-sub">Crédito o débito</span>
                    </div>

                    {/* Mercado Pago */}
                    <div
                      role="radio"
                      aria-checked={modoPago === 'mp'}
                      tabIndex={0}
                      className={`cart-payment-card ${modoPago === 'mp' ? 'is-selected' : ''}`}
                      onClick={() => setModoPago('mp')}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault()
                          setModoPago('mp')
                        }
                      }}
                    >
                      <div className="cart-payment-card-radio" />
                      <span className="cart-payment-card-title">Mercado Pago</span>
                      <span className="cart-payment-card-sub">Yape, saldo MP</span>
                    </div>

                    {/* Métodos guardados del usuario */}
                    {metodosUsuario.map((m) => {
                      const checked = modoPago === 'guardado' && metodoSeleccionado === m.id
                      return (
                        <div
                          key={m.id}
                          role="radio"
                          aria-checked={checked}
                          tabIndex={0}
                          className={`cart-payment-card ${checked ? 'is-selected' : ''}`}
                          onClick={() => {
                            setModoPago('guardado')
                            setMetodoSeleccionado(m.id)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === ' ' || e.key === 'Enter') {
                              e.preventDefault()
                              setModoPago('guardado')
                              setMetodoSeleccionado(m.id)
                            }
                          }}
                        >
                          <div className="cart-payment-card-radio" />
                          <span className="cart-payment-card-title">{m.medioPago?.nombreMedio}</span>
                          <span className="cart-payment-card-sub">{m.datosPago}</span>
                          <Can permiso="METODO_PAGO_GESTIONAR">
                            <button
                              type="button"
                              className="cart-payment-card-del"
                              aria-label={`Eliminar método ${m.medioPago?.nombreMedio}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                setMetodoAEliminar(m.id)
                              }}
                              title="Eliminar método"
                            >
                              <Trash2 size={13} />
                            </button>
                          </Can>
                        </div>
                      )
                    })}

                    {/* Tarjeta punteada + Agregar método */}
                    {!mostrarFormMetodo && (
                      <Can permiso="METODO_PAGO_GESTIONAR">
                        <button
                          type="button"
                          className="cart-payment-card cart-payment-card-add"
                          onClick={() => setMostrarFormMetodo(true)}
                        >
                          <Plus size={16} />
                          <span>+ Agregar método</span>
                        </button>
                      </Can>
                    )}
                  </div>

                  {/* Formulario nuevo método inline */}
                  <Can permiso="METODO_PAGO_GESTIONAR">
                    {mostrarFormMetodo && (
                      <div className="cart-inline-form-box mt-3">
                        <div className="cart-inline-form-header">
                          <span className="cart-inline-form-title">Nuevo método de pago</span>
                          <button
                            type="button"
                            className="cart-inline-close-btn"
                            onClick={() => {
                              setMostrarFormMetodo(false)
                              setNuevosDatosPago('')
                            }}
                            aria-label="Cerrar formulario"
                          >
                            ×
                          </button>
                        </div>

                        <form onSubmit={handleCrearMetodo} className="cart-inline-form">
                          <Select
                            id="nuevoIdMedio"
                            label="Medio de pago"
                            value={nuevoIdMedio}
                            onChange={(e) => {
                              setNuevoIdMedio(Number(e.target.value))
                              setNuevosDatosPago('')
                            }}
                            options={mediosDisponibles.map((m) => ({
                              value: m.id,
                              label: m.nombreMedio,
                            }))}
                            required
                          />

                          {(() => {
                            const medioElegido = mediosDisponibles.find(
                              (m) => m.id === Number(nuevoIdMedio)
                            )
                            const nombreUpper = (medioElegido?.nombreMedio ?? '').toUpperCase()
                            const esYapeOPlin =
                              nombreUpper.includes('YAPE') || nombreUpper.includes('PLIN')

                            return (
                              <Input
                                id="nuevosDatosPago"
                                label={esYapeOPlin ? 'Celular' : 'Número de tarjeta o cuenta'}
                                type="text"
                                inputMode={esYapeOPlin ? 'numeric' : undefined}
                                maxLength={esYapeOPlin ? 9 : undefined}
                                placeholder={esYapeOPlin ? '999 888 777' : '4557 8800 1122 1234'}
                                hint={
                                  esYapeOPlin
                                    ? undefined
                                    : 'Por seguridad solo guardamos los 4 últimos dígitos'
                                }
                                autoComplete="off"
                                value={nuevosDatosPago}
                                onChange={(e) => {
                                  const val = e.target.value
                                  setNuevosDatosPago(
                                    esYapeOPlin ? val.replace(/\D/g, '').slice(0, 9) : val
                                  )
                                }}
                                required
                              />
                            )
                          })()}

                          <div className="cart-inline-actions">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setMostrarFormMetodo(false)
                                setNuevosDatosPago('')
                              }}
                              disabled={guardandoMetodo}
                            >
                              Cancelar
                            </Button>
                            <Button
                              type="submit"
                              variant="primary"
                              size="sm"
                              loading={guardandoMetodo}
                            >
                              Guardar
                            </Button>
                          </div>
                        </form>
                      </div>
                    )}
                  </Can>

                  {/* Aviso de tarjetas de prueba siempre visible encima del formulario de tarjeta */}
                  <Alert type="warning" className="cart-demo-alert">
                    <div className="cart-demo-alert-body">
                      <strong>Modo demo — Tarjetas de prueba (no se cobra dinero real):</strong>
                      <span>
                        Mastercard <code>5031 7557 3453 0604</code> · Visa <code>4009 1753 3280 6176</code>
                      </span>
                      <span>
                        Exp. <code>11/30</code> · CVV <code>123</code> · Titular <code>APRO</code>
                      </span>
                    </div>
                  </Alert>

                  {/* Brick de tarjeta si modoPago === 'tarjeta' */}
                  {modoPago === 'tarjeta' && (
                    <div className="cart-card-brick-wrapper">
                      {puedeCotizarOConfirmar ? (
                        <Can
                          permiso="PEDIDO_CREAR"
                          fallback={
                            <p className="muted mt-4 text-center">
                              Tu cuenta no cuenta con permiso para crear pedidos.
                            </p>
                          }
                        >
                          <MpCardBrick
                            amount={totalConEnvio}
                            email={me?.email}
                            onSubmit={pagarConTarjeta}
                          />
                        </Can>
                      ) : (
                        <>
                          {!direccionSeleccionada || direcciones.length === 0 ? (
                            <p className="cart-disabled-text">
                              Agrega o elige una dirección de entrega
                            </p>
                          ) : errorEnvio ? (
                            <p className="cart-disabled-text">
                              Tu dirección está fuera de cobertura
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 3. Botón de confirmar si no es tarjeta */}
            {modoPago !== 'tarjeta' && (
              <div className="cart-confirm-section">
                {!me ? (
                  <>
                    <Button
                      variant="primary"
                      block
                      disabled
                      className="cart-confirm-btn"
                    >
                      Confirmar pedido
                    </Button>
                    <p className="cart-disabled-text">Inicia sesión para comprar</p>
                  </>
                ) : (
                  <Can
                    permiso="PEDIDO_CREAR"
                    fallback={
                      <p className="muted mt-4 text-center">
                        Tu cuenta no cuenta con permiso para crear pedidos.
                      </p>
                    }
                  >
                    <Button
                      variant="primary"
                      block
                      className="cart-confirm-btn"
                      onClick={handleConfirmarPedido}
                      loading={confirmando}
                      disabled={!puedeConfirmar}
                    >
                      {modoPago === 'mp'
                        ? confirmando
                          ? 'Abriendo Mercado Pago…'
                          : 'Pagar con Mercado Pago'
                        : 'Confirmar pedido'}
                    </Button>
                    {items.length > 0 && (
                      <>
                        {!direccionSeleccionada || direcciones.length === 0 ? (
                          <p className="cart-disabled-text">
                            Agrega o elige una dirección de entrega
                          </p>
                        ) : errorEnvio ? (
                          <p className="cart-disabled-text">
                            Tu dirección está fuera de cobertura
                          </p>
                        ) : modoPago === 'guardado' && !metodoSeleccionado ? (
                          <p className="cart-disabled-text">
                            Agrega un método de pago para continuar
                          </p>
                        ) : null}
                      </>
                    )}
                  </Can>
                )}
              </div>
            )}
          </div>
        </Card>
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

      {/* ConfirmModal para eliminar dirección */}
      <ConfirmModal
        open={direccionAEliminar !== null}
        title="Eliminar dirección"
        message="¿Estás seguro de que deseas eliminar esta dirección de entrega?"
        confirmText="Eliminar"
        danger
        loading={eliminandoDireccion}
        onConfirm={handleEliminarDireccion}
        onClose={() => setDireccionAEliminar(null)}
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
    </div>
  )
}
