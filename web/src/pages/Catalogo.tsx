import { useEffect, useState } from 'react'
import { ArrowDown, BadgeCheck, Check, Image as ImageIcon, RefreshCw, ShieldCheck, ShoppingBag, Truck } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, Input, Loading, Select } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useCart } from '../lib/cart'
import type { Categoria, Genero, Producto, Variante } from '../lib/types'

interface ProductCardProps {
  producto: Producto
  variantes: Variante[]
}

function ProductCard({ producto, variantes }: ProductCardProps) {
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
    <Card className="product-card" padded={false}>
      <div className="product-image-container">
        <div className="product-badge-overlay">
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
            className="product-image"
            loading="lazy"
          />
        ) : (
          <div className="product-placeholder">
            <ImageIcon size={20} strokeWidth={1.5} className="product-placeholder-icon" aria-hidden="true" />
            <span>Sin imagen</span>
          </div>
        )}
      </div>

      <div className="product-info">
        <p className="product-meta">
          {producto.categoria?.nombreCategoria} · {producto.genero?.nombreGenero}
        </p>
        <h3 className="product-title">{producto.nombreProducto}</h3>

        <div className="product-price-row">
          {varianteActual ? (
            <span className="product-price">S/ {varianteActual.precio.toFixed(2)}</span>
          ) : precioDesde !== null ? (
            <span className="product-price">Desde S/ {precioDesde.toFixed(2)}</span>
          ) : (
            <span className="product-price-muted">Próximamente</span>
          )}
        </div>

        <div className="product-variants-box">
          {variantes.length > 0 ? (
            <div className="variant-chips-container">
              <span className="variant-chips-label">Variante:</span>
              <div className="variant-chips" role="group" aria-label="Variantes de producto">
                {variantes.map((v) => {
                  const agotada = !v.estado || v.stock <= 0
                  const seleccionada = v.id === varianteId
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`variant-chip ${seleccionada ? 'selected' : ''} ${agotada ? 'agotado' : ''}`}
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
            </div>
          ) : (
            <p className="muted">Sin variantes disponibles</p>
          )}

          <div className="stock-indicator">
            {varianteActual && (
              <span className={`stock-status ${varianteActual.stock > 0 && varianteActual.estado ? 'in-stock' : 'out-of-stock'}`}>
                <span className="stock-dot" aria-hidden="true" />
                {varianteActual.stock > 0 && varianteActual.estado
                  ? `En stock · ${varianteActual.stock} unidades`
                  : 'Agotado'}
              </span>
            )}
          </div>

          <Button
            type="button"
            variant="primary"
            block
            onClick={handleAgregar}
            disabled={estaAgotado}
          >
            {agregado ? (
              <>
                <Check size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />
                <span>¡Agregado al carrito!</span>
              </>
            ) : estaAgotado ? (
              'Agotado'
            ) : (
              <>
                <ShoppingBag size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />
                <span>Agregar al carrito</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  )
}

export function Catalogo() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [variantes, setVariantes] = useState<Record<number, Variante[]>>({})
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [generos, setGeneros] = useState<Genero[]>([])

  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('todos')
  const [generoFiltro, setGeneroFiltro] = useState<string>('todos')
  const [busqueda, setBusqueda] = useState<string>('')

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
    let vigente = true // descarta respuestas de búsquedas anteriores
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

  const handleLimpiarFiltros = () => {
    setBusqueda('')
    setCategoriaFiltro('todos')
    setGeneroFiltro('todos')
  }

  const handleScrollToGrid = () => {
    document.getElementById('coleccion-productos')?.scrollIntoView({ behavior: 'smooth' })
  }

  const elegirCategoria = (id: string) => {
    setCategoriaFiltro(id)
    handleScrollToGrid()
  }

  // Producto destacado del hero: el primero que tenga foto
  const destacado = (() => {
    for (const p of productos) {
      const v = (variantes[p.id] || []).find((x) => x.foto1)
      if (v?.foto1) return { producto: p, foto: v.foto1, precio: v.precio }
    }
    return null
  })()

  return (
    <div>
      <section className="street-hero full-bleed">
        <span className="street-wordmark" aria-hidden="true">VICKY</span>
        <div className="street-hero-inner">
          <div>
            <p className="street-kicker">Drop 01 · Temporada 2026</p>
            <h1 className="street-title">
              Viste <em>la</em>
              <br />
              calle
            </h1>
            <p className="street-sub">
              Polos, casacas, buzos, jeans y zapatillas con actitud urbana. Hechos para moverte por la ciudad.
            </p>
            <div className="street-cta">
              <Button variant="primary" onClick={handleScrollToGrid}>
                <span>Comprar ahora</span>
                <ArrowDown size={18} strokeWidth={2} className="btn-icon" aria-hidden="true" />
              </Button>
              <Button variant="ghost" onClick={() => elegirCategoria('todos')}>
                Ver todo
              </Button>
            </div>
          </div>

          {destacado && (
            <div className="street-feature">
              <div className="street-feature-frame">
                <img src={destacado.foto} alt={destacado.producto.nombreProducto} />
              </div>
              <div className="street-feature-tag">
                <small>Destacado</small>
                <strong>{destacado.producto.nombreProducto}</strong>
                <span>S/ {destacado.precio.toFixed(2)}</span>
              </div>
              <span className="street-side-label">Nueva colección · 2026</span>
            </div>
          )}
        </div>
      </section>

      {categorias.length > 0 && (
        <nav className="category-band full-bleed" aria-label="Categorías">
          <div className="category-band-inner">
            <span className="category-band-label">Comprar por</span>
            <button
              type="button"
              className="category-chip"
              aria-pressed={categoriaFiltro === 'todos'}
              onClick={() => elegirCategoria('todos')}
            >
              Todo
            </button>
            {categorias.map((c) => (
              <button
                key={c.id}
                type="button"
                className="category-chip"
                aria-pressed={categoriaFiltro === String(c.id)}
                onClick={() => elegirCategoria(String(c.id))}
              >
                {c.nombreCategoria}
              </button>
            ))}
          </div>
        </nav>
      )}

      <div className="perks">
        <div className="perk">
          <Truck size={26} strokeWidth={1.5} className="perk-icon" aria-hidden="true" />
          <div><strong>Envío rápido</strong><span>A todo el Perú</span></div>
        </div>
        <div className="perk">
          <RefreshCw size={26} strokeWidth={1.5} className="perk-icon" aria-hidden="true" />
          <div><strong>Cambios fáciles</strong><span>Talla o color</span></div>
        </div>
        <div className="perk">
          <ShieldCheck size={26} strokeWidth={1.5} className="perk-icon" aria-hidden="true" />
          <div><strong>Pago seguro</strong><span>Yape, Plin y bancos</span></div>
        </div>
        <div className="perk">
          <BadgeCheck size={26} strokeWidth={1.5} className="perk-icon" aria-hidden="true" />
          <div><strong>Calidad garantizada</strong><span>Prendas seleccionadas</span></div>
        </div>
      </div>

      <div id="coleccion-productos" className="catalog-header">
        <div className="section-head">
          <div>
            <p className="section-kicker">Lo más nuevo</p>
            <h2 className="section-title">Colección</h2>
          </div>
          {!cargando && (
            <span className="section-count">
              {productos.length} {productos.length === 1 ? 'producto' : 'productos'}
            </span>
          )}
        </div>

        <div className="catalog-filters">
          <Input
            id="busqueda-catalogo"
            placeholder="Buscar por nombre o descripción..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />

          <Select
            id="filtro-categoria"
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
            options={[
              { value: 'todos', label: 'Todas las categorías' },
              ...categorias.map((c) => ({
                value: String(c.id),
                label: c.nombreCategoria,
              })),
            ]}
          />

          <Select
            id="filtro-genero"
            value={generoFiltro}
            onChange={(e) => setGeneroFiltro(e.target.value)}
            options={[
              { value: 'todos', label: 'Todos los géneros' },
              ...generos.map((g) => ({
                value: String(g.id),
                label: g.nombreGenero,
              })),
            ]}
          />
        </div>
      </div>

      {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

      {cargando ? (
        <Loading text="Cargando catálogo de productos..." />
      ) : productos.length === 0 ? (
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
        <div className="product-grid">
          {productos.map((p) => (
            <ProductCard
              key={p.id}
              producto={p}
              variantes={variantes[p.id] || []}
            />
          ))}
        </div>
      )}
    </div>
  )
}
