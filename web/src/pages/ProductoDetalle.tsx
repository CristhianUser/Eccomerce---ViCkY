import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { Alert, Badge, Button, EmptyState, Loading } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useCart } from '../lib/cart'
import type { Producto, Variante } from '../lib/types'
import { etiquetaGenero } from '../lib/types'
import { ProductCard } from './Catalogo'

export function ProductoDetalle() {
  const { id } = useParams<{ id: string }>()
  const { agregar } = useCart()

  const [producto, setProducto] = useState<Producto | null>(null)
  const [variantes, setVariantes] = useState<Variante[]>([])
  const [relacionados, setRelacionados] = useState<Producto[]>([])
  const [relacionadosVariantes, setRelacionadosVariantes] = useState<Record<number, Variante[]>>({})

  const [colorSeleccionado, setColorSeleccionado] = useState<string>('')
  const [tallaSeleccionada, setTallaSeleccionada] = useState<string>('')
  const [fotoActiva, setFotoActiva] = useState<string | null>(null)

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [noEncontrado, setNoEncontrado] = useState(false)
  const [agregado, setAgregado] = useState(false)

  useEffect(() => {
    if (!id) return
    let activo = true
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setCargando(true)
    setError(null)
    setNoEncontrado(false)

    const cargarDatos = async () => {
      try {
        const [prod, vars] = await Promise.all([
          api<Producto>(`/products/${id}`),
          api<Variante[]>(`/products/${id}/variantes`),
        ])

        if (!activo) return
        setProducto(prod)
        setVariantes(vars)

        // Selección inicial: primera variante con estado && stock > 0 (o primera variante disponible)
        const inicial = vars.find((v) => v.estado && v.stock > 0) || vars[0]
        if (inicial) {
          setColorSeleccionado(inicial.color)
          setTallaSeleccionada(inicial.talla)
          const primeraFoto =
            inicial.foto1 ||
            inicial.foto2 ||
            inicial.foto3 ||
            vars.find((v) => v.foto1)?.foto1 ||
            null
          setFotoActiva(primeraFoto)
        } else {
          setColorSeleccionado('')
          setTallaSeleccionada('')
          setFotoActiva(null)
        }

        // Cargar hasta 4 productos relacionados de la misma categoría excluyendo el actual
        if (prod.categoria?.id) {
          try {
            const prodsCat = await api<Producto[]>(`/products/lista?categoriaId=${prod.categoria.id}`)
            const relProds = prodsCat.filter((p) => p.id !== prod.id).slice(0, 4)
            if (activo) {
              setRelacionados(relProds)
              const varsMap: Record<number, Variante[]> = {}
              await Promise.all(
                relProds.map(async (rp) => {
                  try {
                    const rvars = await api<Variante[]>(`/products/${rp.id}/variantes`)
                    varsMap[rp.id] = rvars
                  } catch {
                    varsMap[rp.id] = []
                  }
                }),
              )
              if (activo) {
                setRelacionadosVariantes(varsMap)
              }
            }
          } catch {
            if (activo) setRelacionados([])
          }
        }
      } catch (err) {
        if (!activo) return
        if (err instanceof ApiError && err.status === 404) {
          setNoEncontrado(true)
        } else {
          setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar el producto')
        }
      } finally {
        if (activo) setCargando(false)
      }
    }

    cargarDatos()

    return () => {
      activo = false
    }
  }, [id])

  // Colores disponibles únicos
  const colores = Array.from(new Set(variantes.map((v) => v.color)))

  // Variantes del color seleccionado
  const variantesDelColor = variantes.filter((v) => v.color === colorSeleccionado)

  // Variante actual fija por color y talla
  const varianteActual =
    variantes.find((v) => v.color === colorSeleccionado && v.talla === tallaSeleccionada) ||
    variantesDelColor[0] ||
    variantes[0] ||
    null

  const handleCambiarColor = (color: string) => {
    setColorSeleccionado(color)
    const varsNuevoColor = variantes.filter((v) => v.color === color)
    const mismaTallaConStock = varsNuevoColor.find(
      (v) => v.talla === tallaSeleccionada && v.estado && v.stock > 0,
    )

    let nuevaTalla = tallaSeleccionada
    if (!mismaTallaConStock) {
      const algunaConStock = varsNuevoColor.find((v) => v.estado && v.stock > 0)
      nuevaTalla = algunaConStock?.talla || varsNuevoColor[0]?.talla || ''
      setTallaSeleccionada(nuevaTalla)
    }

    const varNueva = varsNuevoColor.find((v) => v.talla === nuevaTalla) || varsNuevoColor[0]
    if (varNueva?.foto1) {
      setFotoActiva(varNueva.foto1)
    }
  }

  const handleCambiarTalla = (talla: string) => {
    setTallaSeleccionada(talla)
    const varNueva = variantes.find((v) => v.color === colorSeleccionado && v.talla === talla)
    if (varNueva?.foto1) {
      setFotoActiva(varNueva.foto1)
    }
  }

  // Fotos a mostrar: foto1, foto2, foto3 de la variante elegida; si no tiene, de cualquier variante
  const fotosVariante = varianteActual
    ? ([varianteActual.foto1, varianteActual.foto2, varianteActual.foto3].filter(Boolean) as string[])
    : []

  const fotos = (() => {
    if (fotosVariante.length > 0) return fotosVariante
    const todas: string[] = []
    for (const v of variantes) {
      for (const f of [v.foto1, v.foto2, v.foto3]) {
        if (f && !todas.includes(f)) todas.push(f)
      }
    }
    return todas
  })()

  const fotoMostrada = fotoActiva && fotos.includes(fotoActiva) ? fotoActiva : fotos[0] ?? null

  const estaAgotado = !varianteActual || !varianteActual.estado || varianteActual.stock <= 0

  const handleAgregar = () => {
    if (!varianteActual || estaAgotado) return
    agregar(varianteActual, 1)
    setAgregado(true)
    setTimeout(() => setAgregado(false), 1500)
  }

  if (cargando) {
    return (
      <div className="detalle-page">
        <Loading text="Cargando detalle del producto..." />
      </div>
    )
  }

  if (noEncontrado || !producto) {
    return (
      <div className="detalle-page">
        <EmptyState
          title="Producto no encontrado"
          description="El producto que estás buscando no existe o ya no se encuentra disponible."
          action={
            <Link to="/">
              <Button variant="primary">Volver al catálogo</Button>
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="detalle-page">
      {/* Breadcrumb superior */}
      <nav className="detalle-breadcrumb" aria-label="Ruta de navegación">
        <Link to="/" className="detalle-breadcrumb-back">
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>Volver al catálogo</span>
        </Link>
        <span className="detalle-breadcrumb-separator" aria-hidden="true">/</span>
        <span className="detalle-breadcrumb-category">
          {producto.categoria?.nombreCategoria || 'Productos'}
        </span>
        <span className="detalle-breadcrumb-separator" aria-hidden="true">/</span>
        <span className="detalle-breadcrumb-current" aria-current="page">
          {producto.nombreProducto}
        </span>
      </nav>

      {error && (
        <div className="detalle-alert-wrapper">
          <Alert type="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      {/* Contenedor principal: Galería (~55%) e Info (~45%) */}
      <div className="detalle-layout">
        {/* Galería izquierda */}
        <section className="detalle-gallery" aria-label="Galería de imágenes">
          <div className="detalle-main-image-box">
            <div className="detalle-badge-overlay">
              {estaAgotado ? (
                <Badge tone="danger">Agotado</Badge>
              ) : (
                <Badge tone="accent">Drop 2026</Badge>
              )}
            </div>

            {fotoMostrada ? (
              <img
                src={fotoMostrada}
                alt={producto.nombreProducto}
                className="detalle-main-image"
              />
            ) : (
              <div className="product-placeholder detalle-placeholder">
                <ImageIcon size={32} strokeWidth={1.5} className="product-placeholder-icon" aria-hidden="true" />
                <span>Sin imagen</span>
              </div>
            )}
          </div>

          {fotos.length > 1 && (
            <div className="detalle-thumbnails" role="group" aria-label="Miniaturas del producto">
              {fotos.map((f, index) => {
                const activa = fotoMostrada === f
                return (
                  <button
                    key={index}
                    type="button"
                    className={`detalle-thumbnail-btn ${activa ? 'active' : ''}`}
                    onClick={() => setFotoActiva(f)}
                    aria-label={`Ver foto ${index + 1}`}
                    aria-pressed={activa}
                  >
                    <img src={f} alt={`${producto.nombreProducto} miniatura ${index + 1}`} />
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* Panel de información derecho */}
        <section className="detalle-info" aria-label="Información del producto">
          <div className="detalle-header">
            <div className="detalle-meta-badge">
              <Badge tone="accent">
                {producto.categoria?.nombreCategoria || 'Colección'} · {etiquetaGenero(producto.genero) || 'Unisex'}
              </Badge>
            </div>
            <h1 className="detalle-title">{producto.nombreProducto}</h1>
            <p className="detalle-code">Código: {producto.codigoProducto}</p>
          </div>

          <div className="detalle-price-row">
            {varianteActual ? (
              <span className="detalle-price">S/ {varianteActual.precio.toFixed(2)}</span>
            ) : (
              <span className="detalle-price-muted">Próximamente</span>
            )}
          </div>

          {/* Selector de COLOR (chips) */}
          {colores.length > 0 && (
            <div className="detalle-selector-box">
              <div className="detalle-selector-label-row">
                <span className="detalle-selector-label">Color:</span>
                <strong className="detalle-selector-value">{colorSeleccionado || 'No seleccionado'}</strong>
              </div>
              <div className="detalle-color-chips" role="group" aria-label="Seleccionar color">
                {colores.map((c) => {
                  const seleccionado = c === colorSeleccionado
                  const tieneStock = variantes.some(
                    (v) => v.color === c && v.estado && v.stock > 0,
                  )
                  return (
                    <button
                      key={c}
                      type="button"
                      className={`detalle-color-chip ${seleccionado ? 'selected' : ''} ${!tieneStock ? 'sin-stock' : ''}`}
                      aria-pressed={seleccionado}
                      onClick={() => handleCambiarColor(c)}
                      title={!tieneStock ? `${c} (Agotado en todas las tallas)` : c}
                    >
                      <span className="detalle-color-chip-text">{c}</span>
                      {!tieneStock && <span className="detalle-chip-tag-muted">Agotado</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Selector de TALLA (botones redondeados tipo pill) */}
          {variantesDelColor.length > 0 && (
            <div className="detalle-selector-box">
              <div className="detalle-selector-label-row">
                <span className="detalle-selector-label">Talla:</span>
                <strong className="detalle-selector-value">{tallaSeleccionada || 'No seleccionada'}</strong>
              </div>
              <div className="detalle-talla-pills" role="group" aria-label="Seleccionar talla">
                {variantesDelColor.map((v) => {
                  const agotada = !v.estado || v.stock <= 0
                  const seleccionada = v.talla === tallaSeleccionada
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`detalle-talla-pill ${seleccionada ? 'selected' : ''} ${agotada ? 'agotada' : ''}`}
                      aria-pressed={seleccionada}
                      disabled={agotada}
                      onClick={() => handleCambiarTalla(v.talla)}
                      title={agotada ? `Talla ${v.talla} (Agotada)` : `Talla ${v.talla}`}
                    >
                      {v.talla}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Indicador de stock */}
          <div className="detalle-stock-box">
            {varianteActual && (
              <span
                className={`stock-status ${
                  varianteActual.stock > 0 && varianteActual.estado ? 'in-stock' : 'out-of-stock'
                }`}
              >
                <span className="stock-dot" aria-hidden="true" />
                {varianteActual.stock > 0 && varianteActual.estado
                  ? `En stock · ${varianteActual.stock} unidades disponibles`
                  : 'Agotado temporalmente'}
              </span>
            )}
          </div>

          {/* Botón de acción Agregar al carrito */}
          <div className="detalle-actions">
            <Button
              type="button"
              variant="primary"
              block
              onClick={handleAgregar}
              disabled={estaAgotado}
              className="detalle-add-btn"
            >
              {agregado ? (
                <>
                  <Check size={18} strokeWidth={2} className="btn-icon" aria-hidden="true" />
                  <span>¡Agregado al carrito!</span>
                </>
              ) : estaAgotado ? (
                'Agotado'
              ) : (
                <>
                  <ShoppingBag size={18} strokeWidth={2} className="btn-icon" aria-hidden="true" />
                  <span>Agregar al carrito</span>
                </>
              )}
            </Button>
          </div>

          {/* Bloque desplegable Descripción */}
          <details className="detalle-accordion" open>
            <summary className="detalle-accordion-summary">
              <span>Descripción del producto</span>
              <ChevronDown size={18} strokeWidth={2} className="detalle-accordion-icon" aria-hidden="true" />
            </summary>
            <div className="detalle-accordion-content">
              <p>{producto.descripcionProducto || 'Prenda de alta calidad con diseño streetwear original.'}</p>
            </div>
          </details>

          {/* Beneficios de compra */}
          <div className="detalle-perks">
            <div className="detalle-perk-item">
              <Truck size={18} strokeWidth={1.5} className="detalle-perk-icon" aria-hidden="true" />
              <div>
                <strong>Envío a todo el Perú</strong>
                <span>Entregas rápidas a domicilio y provincias</span>
              </div>
            </div>
            <div className="detalle-perk-item">
              <RefreshCw size={18} strokeWidth={1.5} className="detalle-perk-icon" aria-hidden="true" />
              <div>
                <strong>Cambios fáciles</strong>
                <span>Cambia de talla o color sin complicaciones</span>
              </div>
            </div>
            <div className="detalle-perk-item">
              <ShieldCheck size={18} strokeWidth={1.5} className="detalle-perk-icon" aria-hidden="true" />
              <div>
                <strong>Compra 100% segura</strong>
                <span>Yape, Plin y transferencias bancarias</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Sección "También te puede gustar" */}
      {relacionados.length > 0 && (
        <section className="detalle-relacionados" aria-labelledby="relacionados-titulo">
          <div className="section-head">
            <div>
              <p className="section-kicker">Recomendados para ti</p>
              <h2 id="relacionados-titulo" className="section-title">
                También te puede gustar
              </h2>
            </div>
          </div>
          <div className="product-grid">
            {relacionados.map((rel) => (
              <ProductCard
                key={rel.id}
                producto={rel}
                variantes={relacionadosVariantes[rel.id] || []}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
