import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, IconButton, Loading } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useCart } from '../lib/cart'
import type { Categoria, Genero, Producto, Variante } from '../lib/types'
import { etiquetaGenero } from '../lib/types'
import './Catalogo.css'

export interface ProductCardProps {
  producto: Producto
  variantes: Variante[]
}

export function ProductCard({ producto, variantes }: ProductCardProps) {
  const { agregar } = useCart()
  const [varianteId, setVarianteId] = useState<number | null>(() => {
    const conStock = variantes.find((v) => v.estado && v.stock > 0)
    return conStock ? conStock.id : variantes[0]?.id ?? null
  })
  const [agregado, setAgregado] = useState(false)

  const varianteActual = variantes.find((v) => v.id === varianteId) || null

  const precioDesde =
    variantes.length > 0 ? Math.min(...variantes.map((v) => v.precio)) : null

  const foto =
    varianteActual?.foto1 ||
    variantes.find((v) => v.foto1)?.foto1 ||
    null

  const estaAgotado =
    !varianteActual || !varianteActual.estado || varianteActual.stock <= 0

  const handleAgregar = () => {
    if (!varianteActual || estaAgotado) return
    agregar(varianteActual, 1)
    setAgregado(true)
    setTimeout(() => setAgregado(false), 1500)
  }

  return (
    <Card className="cat-card" padded={false}>
      <Link
        to={`/producto/${producto.id}`}
        className="cat-card-media"
        aria-label={`Ver detalle de ${producto.nombreProducto}`}
      >
        <div className="cat-card-badge">
          {estaAgotado ? (
            <Badge tone="danger">Agotado</Badge>
          ) : (
            <Badge tone="accent">Nuevo</Badge>
          )}
        </div>

        {foto ? (
          <img
            src={foto}
            alt={producto.nombreProducto}
            className="cat-card-img"
            loading="lazy"
          />
        ) : (
          <div className="cat-card-placeholder">
            <ImageIcon size={20} strokeWidth={1.5} aria-hidden="true" />
            <span>Sin imagen</span>
          </div>
        )}
      </Link>

      <div className="cat-card-body">
        {(producto.categoria?.nombreCategoria || etiquetaGenero(producto.genero)) && (
          <p className="cat-card-meta">
            {[producto.categoria?.nombreCategoria, etiquetaGenero(producto.genero)]
              .filter(Boolean)
              .join(' / ')}
          </p>
        )}

        <h3 className="cat-card-title">
          <Link to={`/producto/${producto.id}`}>{producto.nombreProducto}</Link>
        </h3>

        {variantes.length > 1 && (
          <div className="cat-card-variants" role="group" aria-label="Variantes de producto">
            {variantes.map((v) => {
              const agotada = !v.estado || v.stock <= 0
              const seleccionada = v.id === varianteId
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`cat-variant-pill ${seleccionada ? 'is-selected' : ''} ${agotada ? 'is-out' : ''}`}
                  aria-pressed={seleccionada}
                  disabled={agotada}
                  onClick={() => setVarianteId(v.id)}
                  title={agotada ? `${v.talla} · ${v.color} (Agotado)` : `${v.talla} · ${v.color}`}
                >
                  {v.talla} · {v.color}
                </button>
              )
            })}
          </div>
        )}

        <div className="cat-card-footer">
          <div>
            {varianteActual ? (
              <span className="cat-card-price">S/ {varianteActual.precio.toFixed(2)}</span>
            ) : precioDesde !== null ? (
              <span className="cat-card-price">Desde S/ {precioDesde.toFixed(2)}</span>
            ) : (
              <span className="cat-card-price-muted">Próximamente</span>
            )}
          </div>

          <IconButton
            variant="primary"
            size="sm"
            className="cat-card-bag-btn"
            label={
              agregado
                ? 'Agregado al carrito'
                : estaAgotado
                  ? 'Producto agotado'
                  : `Agregar ${producto.nombreProducto} al carrito`
            }
            onClick={handleAgregar}
            disabled={estaAgotado}
          >
            {agregado ? (
              <Check size={17} strokeWidth={2} aria-hidden="true" />
            ) : (
              <ShoppingBag size={17} strokeWidth={2} aria-hidden="true" />
            )}
          </IconButton>
        </div>
      </div>
    </Card>
  )
}

/** Portada fija de la categoría: public/categorias/gorros.jpg, zapatillas.jpg… (sin tildes, en minúsculas). */
const portadaCategoria = (nombre: string) =>
  `/categorias/${nombre.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase().replace(/\s+/g, '-')}.jpg`

export type OrdenCatalogo = 'recomendado' | 'precio_asc' | 'precio_desc' | 'nombre_asc'

export function Catalogo() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [variantes, setVariantes] = useState<Record<number, Variante[]>>({})
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [generos, setGeneros] = useState<Genero[]>([])
  const [fotosCategoria, setFotosCategoria] = useState<Record<number, string>>({})
  // Categorías sin imagen propia en public/categorias/<nombre>.jpg
  const [sinPortada, setSinPortada] = useState<Record<number, boolean>>({})

  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('todos')
  const [generoFiltro, setGeneroFiltro] = useState<string>('todos')
  const [busqueda, setBusqueda] = useState<string>('')
  const [orden, setOrden] = useState<OrdenCatalogo>('recomendado')
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false)

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Cargar categorías y géneros una sola vez al inicio
  useEffect(() => {
    const cargarFiltros = async () => {
      try {
        const [cats, gens] = await Promise.all([
          api<Categoria[]>('/products/categorias'),
          api<Genero[]>('/products/generos'),
        ])
        setCategorias(cats)
        setGeneros(gens)
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar filtros')
      }
    }

    cargarFiltros()
  }, [])

  // Cargar productos con debounce de 300 ms al cambiar búsqueda o filtros
  useEffect(() => {
    let vigente = true
    setCargando(true)
    const timer = setTimeout(async () => {
      try {
        setError(null)
        const params = new URLSearchParams()
        if (categoriaFiltro && categoriaFiltro !== 'todos') {
          params.append('categoriaId', categoriaFiltro)
        }
        if (generoFiltro && generoFiltro !== 'todos') {
          params.append('generoId', generoFiltro)
        }
        if (busqueda.trim()) {
          params.append('q', busqueda.trim())
        }
        const query = params.toString() ? `?${params.toString()}` : ''
        const prods = await api<Producto[]>(`/products/lista${query}`)
        if (!vigente) return
        setProductos(prods)

        // Cargar variantes por producto
        const varsMap: Record<number, Variante[]> = {}
        await Promise.all(
          prods.map(async (p) => {
            try {
              const vars = await api<Variante[]>(`/products/${p.id}/variantes`)
              varsMap[p.id] = vars
            } catch {
              varsMap[p.id] = []
            }
          }),
        )
        if (vigente) setVariantes(varsMap)
      } catch (err) {
        if (vigente) setError(err instanceof ApiError ? err.message : 'Error inesperado al cargar el catálogo')
      } finally {
        if (vigente) setCargando(false)
      }
    }, 300)

    return () => { vigente = false; clearTimeout(timer) }
  }, [busqueda, categoriaFiltro, generoFiltro])

  // Recordar la primera foto disponible de cada categoría a partir de los productos ya cargados
  useEffect(() => {
    setFotosCategoria((prev) => {
      const next = { ...prev }
      let cambio = false
      for (const p of productos) {
        const catId = p.categoria?.id
        if (!catId || next[catId]) continue
        const pVars = variantes[p.id] || []
        const foto = pVars.find((v) => v.foto1)?.foto1
        if (foto) {
          next[catId] = foto
          cambio = true
        }
      }
      return cambio ? next : prev
    })
  }, [productos, variantes])

  const handleLimpiarFiltros = () => {
    setBusqueda('')
    setCategoriaFiltro('todos')
    setGeneroFiltro('todos')
    setOrden('recomendado')
  }

  const hayFiltrosActivos =
    busqueda.trim() !== '' ||
    categoriaFiltro !== 'todos' ||
    generoFiltro !== 'todos' ||
    orden !== 'recomendado'

  const chipsActivos = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = []
    if (categoriaFiltro !== 'todos') {
      const cat = categorias.find((c) => String(c.id) === categoriaFiltro)
      chips.push({
        key: 'categoria',
        label: cat ? cat.nombreCategoria : 'Categoría',
        onRemove: () => setCategoriaFiltro('todos'),
      })
    }
    if (generoFiltro !== 'todos') {
      const gen = generos.find((g) => String(g.id) === generoFiltro)
      chips.push({
        key: 'genero',
        label: gen ? etiquetaGenero(gen) : 'Género',
        onRemove: () => setGeneroFiltro('todos'),
      })
    }
    if (busqueda.trim()) {
      chips.push({
        key: 'busqueda',
        label: `"${busqueda.trim()}"`,
        onRemove: () => setBusqueda(''),
      })
    }
    return chips
  }, [categoriaFiltro, generoFiltro, busqueda, categorias, generos])

  const productosOrdenados = useMemo(() => {
    if (orden === 'recomendado') return productos
    const copia = [...productos]
    const getPrecioMinimo = (p: Producto) => {
      const pVars = variantes[p.id]
      if (!pVars || pVars.length === 0) return Infinity
      return Math.min(...pVars.map((v) => v.precio))
    }

    if (orden === 'precio_asc') {
      return copia.sort((a, b) => getPrecioMinimo(a) - getPrecioMinimo(b) || 0) // Infinity - Infinity = NaN → 0
    }
    if (orden === 'precio_desc') {
      return copia.sort((a, b) => {
        const pA = getPrecioMinimo(a)
        const pB = getPrecioMinimo(b)
        if (pA === Infinity && pB === Infinity) return 0
        if (pA === Infinity) return 1
        if (pB === Infinity) return -1
        return pB - pA
      })
    }
    if (orden === 'nombre_asc') {
      return copia.sort((a, b) =>
        a.nombreProducto.localeCompare(b.nombreProducto, 'es', { sensitivity: 'base' })
      )
    }
    return copia
  }, [productos, orden, variantes])

  const handleScrollToGrid = () => {
    document.getElementById('coleccion-productos')?.scrollIntoView({ behavior: 'smooth' })
  }

  const elegirCategoria = (id: string) => {
    setCategoriaFiltro(id)
    handleScrollToGrid()
  }

  // Lista de slides destacados: hasta 8 variantes con foto1, priorizando stock > 0 y estado = true
  const slidesDestacados = useMemo(() => {
    const conStock: {
      productoId: number
      nombreProducto: string
      varianteId: number
      foto: string
      talla: string
      color: string
      precio: number
    }[] = []
    const sinStock: typeof conStock = []

    for (const p of productos) {
      const pVars = variantes[p.id] || []
      for (const v of pVars) {
        if (v.foto1) {
          const item = {
            productoId: p.id,
            nombreProducto: p.nombreProducto,
            varianteId: v.id,
            foto: v.foto1,
            talla: v.talla,
            color: v.color,
            precio: v.precio,
          }
          if (v.estado && v.stock > 0) {
            conStock.push(item)
          } else {
            sinStock.push(item)
          }
        }
      }
    }

    return [...conStock, ...sinStock].slice(0, 8)
  }, [productos, variantes])

  const [slideActualIdx, setSlideActualIdx] = useState(0)
  const [sliderPausado, setSliderPausado] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
    return false
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches)
    mediaQuery.addEventListener('change', handler)
    return () => mediaQuery.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    if (slideActualIdx >= slidesDestacados.length && slidesDestacados.length > 0) {
      setSlideActualIdx(0)
    }
  }, [slidesDestacados.length, slideActualIdx])

  useEffect(() => {
    if (slidesDestacados.length <= 1 || sliderPausado || reduceMotion) return

    const timer = setInterval(() => {
      setSlideActualIdx((prev) => (prev + 1) % slidesDestacados.length)
    }, 4000)

    return () => clearInterval(timer)
  }, [slidesDestacados.length, sliderPausado, reduceMotion])

  const anteriorSlide = () => {
    setSlideActualIdx((prev) => (prev - 1 + slidesDestacados.length) % slidesDestacados.length)
  }

  const siguienteSlide = () => {
    setSlideActualIdx((prev) => (prev + 1) % slidesDestacados.length)
  }

  return (
    <div className="cat-page">
      {/* 1. Hero compacto */}
      <section className="cat-hero">
        <div className="cat-hero-inner">
          <div className="cat-hero-copy">
            <span className="cat-hero-eyebrow">Nueva temporada 2026</span>
            <h1 className="cat-hero-title">Esenciales urbanos para cada día</h1>
            <p className="cat-hero-sub">
              Polos, casacas, buzos, jeans y zapatillas seleccionados con cortes limpios y materiales pensados para durar.
            </p>
            <div className="cat-hero-actions">
              <Button variant="primary" onClick={handleScrollToGrid}>
                <span>Ver colección</span>
                <ArrowDown size={17} strokeWidth={2} className="btn-icon" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                className="cat-btn-outline"
                onClick={() => elegirCategoria('todos')}
              >
                Explorar todo
              </Button>
            </div>
          </div>

          {slidesDestacados.length > 0 && (
            <div
              className="cat-hero-showcase"
              onMouseEnter={() => setSliderPausado(true)}
              onMouseLeave={() => setSliderPausado(false)}
              role="region"
              aria-roledescription="carousel"
              aria-label="Productos destacados"
            >
              <div className="cat-hero-track">
                {slidesDestacados.map((slide, idx) => {
                  const activo = idx === slideActualIdx
                  return (
                    <div
                      key={slide.varianteId}
                      className={`cat-hero-slide ${activo ? 'is-active' : ''}`}
                      aria-hidden={!activo}
                    >
                      <Link
                        to={`/producto/${slide.productoId}`}
                        className="cat-hero-frame"
                        aria-label={`Ver producto ${slide.nombreProducto}`}
                        tabIndex={activo ? 0 : -1}
                      >
                        <img src={slide.foto} alt={slide.nombreProducto} />
                      </Link>
                      <div className="cat-hero-card-tag">
                        <div className="cat-hero-card-info">
                          <strong>{slide.nombreProducto}</strong>
                          <span className="cat-hero-card-variant">
                            {slide.talla} · {slide.color}
                          </span>
                        </div>
                        <span className="cat-hero-card-price">
                          S/ {slide.precio.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {slidesDestacados.length > 1 && (
                <>
                  <button
                    type="button"
                    className="cat-hero-arrow is-prev"
                    onClick={anteriorSlide}
                    aria-label="Slide anterior"
                  >
                    <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="cat-hero-arrow is-next"
                    onClick={siguienteSlide}
                    aria-label="Siguiente slide"
                  >
                    <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
                  </button>

                  <div
                    className="cat-hero-dots"
                    role="tablist"
                    aria-label="Indicadores del slider"
                  >
                    {slidesDestacados.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        role="tab"
                        className={`cat-hero-dot ${idx === slideActualIdx ? 'is-active' : ''}`}
                        aria-selected={idx === slideActualIdx}
                        aria-label={`Ir al slide ${idx + 1}`}
                        onClick={() => setSlideActualIdx(idx)}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. Franja de beneficios justo debajo del hero */}
      <section className="cat-perks" aria-label="Beneficios de compra">
        <div className="cat-perk">
          <Truck size={22} strokeWidth={1.75} className="cat-perk-icon" aria-hidden="true" />
          <div className="cat-perk-text">
            <strong className="cat-perk-title">Envío gratis desde S/ 199</strong>
            <span className="cat-perk-sub">Despachos rápidos a todo el Perú</span>
          </div>
        </div>
        <div className="cat-perk">
          <RefreshCw size={22} strokeWidth={1.75} className="cat-perk-icon" aria-hidden="true" />
          <div className="cat-perk-text">
            <strong className="cat-perk-title">Cambios en 30 días</strong>
            <span className="cat-perk-sub">Por talla o color sin complicaciones</span>
          </div>
        </div>
        <div className="cat-perk">
          <ShieldCheck size={22} strokeWidth={1.75} className="cat-perk-icon" aria-hidden="true" />
          <div className="cat-perk-text">
            <strong className="cat-perk-title">Pago seguro con Mercado Pago</strong>
            <span className="cat-perk-sub">Tarjetas, Yape y Plin protegidos</span>
          </div>
        </div>
        <div className="cat-perk">
          <Clock size={22} strokeWidth={1.75} className="cat-perk-icon" aria-hidden="true" />
          <div className="cat-perk-text">
            <strong className="cat-perk-title">Atención L–S 9:00–19:00</strong>
            <span className="cat-perk-sub">Soporte directo para tus pedidos</span>
          </div>
        </div>
      </section>

      {/* 3. Compra por categoría */}
      {categorias.length > 0 && (
        <section className="cat-section" aria-label="Compra por categoría">
          <div className="cat-section-header">
            <h2 className="cat-section-title">Compra por categoría</h2>
            <button
              type="button"
              className="cat-view-all"
              onClick={() => elegirCategoria('todos')}
            >
              Ver todo →
            </button>
          </div>

          <div className="cat-category-grid">
            {categorias.map((c) => {
              const fotoCat = fotosCategoria[c.id]
              const activa = categoriaFiltro === String(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`cat-category-card ${activa ? 'is-active' : ''}`}
                  aria-pressed={activa}
                  onClick={() => elegirCategoria(String(c.id))}
                >
                  <div className="cat-category-media">
                    {!sinPortada[c.id] || fotoCat ? (
                      <img
                        src={sinPortada[c.id] ? fotoCat : portadaCategoria(c.nombreCategoria)}
                        onError={() => setSinPortada((prev) => ({ ...prev, [c.id]: true }))}
                        alt={c.nombreCategoria}
                        className="cat-category-img"
                        loading="lazy"
                      />
                    ) : (
                      <div className="cat-category-placeholder">
                        <ImageIcon size={24} strokeWidth={1.5} aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="cat-category-footer">
                    <span className="cat-category-name">{c.nombreCategoria}</span>
                    <span className="cat-category-arrow" aria-hidden="true">→</span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* 4 y 5. Barra lateral de filtros y Grid de productos ("Colección") */}
      <section id="coleccion-productos" className="cat-section">
        <div className="cat-section-header">
          <div className="cat-section-title-group">
            <h2 className="cat-section-title">Colección</h2>
          </div>
          {hayFiltrosActivos && (
            <button
              type="button"
              className="cat-view-all"
              onClick={handleLimpiarFiltros}
            >
              Ver todo →
            </button>
          )}
        </div>

        <div className="cat-collection-layout">
          <aside
            className={`cat-sidebar ${filtrosAbiertos ? 'is-open' : ''}`}
            aria-label="Filtros del catálogo"
          >
            <div className="cat-sidebar-header">
              <div className="cat-sidebar-title">
                <SlidersHorizontal size={18} strokeWidth={2} aria-hidden="true" />
                <span>Filtros</span>
              </div>
            </div>

            <div className="cat-search-box">
              <input
                type="text"
                id="cat-sidebar-search"
                className="cat-search-input"
                placeholder="Buscar prendas..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                aria-label="Buscar prendas"
              />
              <Search size={16} strokeWidth={2} className="cat-search-icon" aria-hidden="true" />
            </div>

            <div className="cat-filter-group">
              <h3 className="cat-filter-heading">Categoría</h3>
              <div className="cat-filter-list" role="group" aria-label="Filtrar por categoría">
                <button
                  type="button"
                  className={`cat-filter-btn ${categoriaFiltro === 'todos' ? 'is-active' : ''}`}
                  aria-pressed={categoriaFiltro === 'todos'}
                  onClick={() => setCategoriaFiltro('todos')}
                >
                  Todas
                </button>
                {categorias.map((c) => {
                  const activa = categoriaFiltro === String(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`cat-filter-btn ${activa ? 'is-active' : ''}`}
                      aria-pressed={activa}
                      onClick={() => setCategoriaFiltro(String(c.id))}
                    >
                      {c.nombreCategoria}
                    </button>
                  )
                })}
              </div>
            </div>

            {generos.length > 0 && (
              <div className="cat-filter-group">
                <h3 className="cat-filter-heading">Género</h3>
                <div className="cat-filter-list" role="group" aria-label="Filtrar por género">
                  <button
                    type="button"
                    className={`cat-filter-btn ${generoFiltro === 'todos' ? 'is-active' : ''}`}
                    aria-pressed={generoFiltro === 'todos'}
                    onClick={() => setGeneroFiltro('todos')}
                  >
                    Todos
                  </button>
                  {generos.map((g) => {
                    const activo = generoFiltro === String(g.id)
                    return (
                      <button
                        key={g.id}
                        type="button"
                        className={`cat-filter-btn ${activo ? 'is-active' : ''}`}
                        aria-pressed={activo}
                        onClick={() => setGeneroFiltro(String(g.id))}
                      >
                        {etiquetaGenero(g)}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {hayFiltrosActivos && (
              <div className="cat-sidebar-actions">
                <Button
                  variant="ghost"
                  size="sm"
                  block
                  className="cat-btn-clear"
                  onClick={handleLimpiarFiltros}
                >
                  Limpiar filtros
                </Button>
              </div>
            )}
          </aside>

          <div className="cat-main-content">
            <div className="cat-toolbar">
              <div className="cat-toolbar-left">
                <button
                  type="button"
                  className="cat-mobile-filter-btn"
                  aria-expanded={filtrosAbiertos}
                  onClick={() => setFiltrosAbiertos((prev) => !prev)}
                >
                  <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Filtros</span>
                  {hayFiltrosActivos && <span className="cat-filter-dot" aria-hidden="true" />}
                </button>

                <span className="cat-toolbar-count">
                  Mostrando {productosOrdenados.length}{' '}
                  {productosOrdenados.length === 1 ? 'producto' : 'productos'}
                </span>

                {chipsActivos.length > 0 && (
                  <div className="cat-toolbar-chips" role="group" aria-label="Filtros activos">
                    {chipsActivos.map((chip) => (
                      <span key={chip.key} className="cat-chip">
                        <span>{chip.label}</span>
                        <button
                          type="button"
                          className="cat-chip-remove"
                          onClick={chip.onRemove}
                          aria-label={`Quitar filtro ${chip.label}`}
                        >
                          <X size={12} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="cat-toolbar-right">
                <label htmlFor="cat-toolbar-sort" className="cat-toolbar-sort-label">
                  Ordenar:
                </label>
                <select
                  id="cat-toolbar-sort"
                  className="cat-select"
                  value={orden}
                  onChange={(e) => setOrden(e.target.value as OrdenCatalogo)}
                  aria-label="Ordenar productos"
                >
                  <option value="recomendado">Recomendado</option>
                  <option value="precio_asc">Precio: menor a mayor</option>
                  <option value="precio_desc">Precio: mayor a menor</option>
                  <option value="nombre_asc">Nombre A–Z</option>
                </select>
              </div>
            </div>

            {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

            {cargando ? (
              <Loading text="Cargando catálogo de productos..." />
            ) : productosOrdenados.length === 0 ? (
              <EmptyState
                title="Sin resultados"
                description="No se encontraron productos que coincidan con la búsqueda."
                action={
                  <Button variant="ghost" onClick={handleLimpiarFiltros}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <div className="cat-product-grid">
                {productosOrdenados.map((p) => (
                  <ProductCard
                    key={p.id}
                    producto={p}
                    variantes={variantes[p.id] || []}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
