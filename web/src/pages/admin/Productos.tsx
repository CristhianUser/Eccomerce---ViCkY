import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react'
import { ImageOff, Layers, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Categoria, Genero, Producto, Variante } from '../../lib/types'
import { Can } from '../../components/Can'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  FormGrid,
  Input,
  Loading,
  Modal,
  Select,
  Textarea,
} from '../../components/ui'

export function Productos() {
  const { puede } = useAuth()
  const soloStock = puede('STOCK_ACTUALIZAR') && !puede('PRODUCTO_CREAR')

  const [productos, setProductos] = useState<Producto[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [generos, setGeneros] = useState<Genero[]>([])
  const [cargando, setCargando] = useState(true)

  const [error, setError] = useState<string | null>(null)
  const [mensajeOk, setMensajeOk] = useState<string | null>(null)

  // Modal crear producto
  const [modalProducto, setModalProducto] = useState(false)
  const [categoriaId, setCategoriaId] = useState<string>('')
  const [generoId, setGeneroId] = useState<string>('')
  const [nombreProducto, setNombreProducto] = useState('')
  const [descripcionProducto, setDescripcionProducto] = useState('')
  const [creandoProducto, setCreandoProducto] = useState(false)

  // Modal editar producto
  const [productoEditando, setProductoEditando] = useState<Producto | null>(null)
  const [editCategoriaId, setEditCategoriaId] = useState<string>('')
  const [editGeneroId, setEditGeneroId] = useState<string>('')
  const [editNombreProducto, setEditNombreProducto] = useState('')
  const [editDescripcionProducto, setEditDescripcionProducto] = useState('')
  const [guardandoProducto, setGuardandoProducto] = useState(false)

  // Confirmar eliminar producto
  const [productoAEliminar, setProductoAEliminar] = useState<Producto | null>(null)
  const [eliminandoProducto, setEliminandoProducto] = useState(false)

  // Producto seleccionado y sus variantes
  const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null)
  const [variantes, setVariantes] = useState<Variante[]>([])
  const [cargandoVariantes, setCargandoVariantes] = useState(false)
  const [stockEdicion, setStockEdicion] = useState<Record<string, string>>({})
  const [guardandoStock, setGuardandoStock] = useState<string | null>(null)
  const [confirmandoEliminar, setConfirmandoEliminar] = useState<string | null>(null)
  const [eliminandoVariante, setEliminandoVariante] = useState<string | null>(null)

  // Modal agregar variante
  const [modalVariante, setModalVariante] = useState(false)
  const [talla, setTalla] = useState('')
  const [color, setColor] = useState('')
  const [stockVariante, setStockVariante] = useState('')
  const [precioVariante, setPrecioVariante] = useState('')
  const [foto1, setFoto1] = useState<File | null>(null)
  const [foto2, setFoto2] = useState<File | null>(null)
  const [foto3, setFoto3] = useState<File | null>(null)
  const [creandoVariante, setCreandoVariante] = useState(false)

  // Modal editar variante
  const [varianteEditando, setVarianteEditando] = useState<Variante | null>(null)
  const [editTallaVariante, setEditTallaVariante] = useState('')
  const [editColorVariante, setEditColorVariante] = useState('')
  const [editPrecioVariante, setEditPrecioVariante] = useState('')
  const [editStockVariante, setEditStockVariante] = useState('')
  const [editFotoFiles, setEditFotoFiles] = useState<[File | null, File | null, File | null]>([null, null, null])
  const [editFotoPreviews, setEditFotoPreviews] = useState<[string | null, string | null, string | null]>([null, null, null])
  const [editQuitarFotos, setEditQuitarFotos] = useState<[boolean, boolean, boolean]>([false, false, false])
  const [guardandoVariante, setGuardandoVariante] = useState(false)
  const previewsRef = useRef<[string | null, string | null, string | null]>([null, null, null])

  useEffect(() => {
    previewsRef.current = editFotoPreviews
  }, [editFotoPreviews])

  useEffect(() => {
    return () => {
      for (const url of previewsRef.current) {
        if (url) URL.revokeObjectURL(url)
      }
    }
  }, [])

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const [listaProductos, listaCategorias, listaGeneros] = await Promise.all([
        api<Producto[]>('/products/lista'),
        api<Categoria[]>('/products/categorias'),
        api<Genero[]>('/products/generos'),
      ])
      setProductos(listaProductos)
      setCategorias(listaCategorias)
      setGeneros(listaGeneros)
      if (listaCategorias.length > 0) {
        setCategoriaId((prev) => prev || String(listaCategorias[0].id))
      }
      if (listaGeneros.length > 0) {
        setGeneroId((prev) => prev || String(listaGeneros[0].id))
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }, [])

  const cargarVariantes = useCallback(async (prod: Producto) => {
    setCargandoVariantes(true)
    setError(null)
    setConfirmandoEliminar(null)
    try {
      const lista = await api<Variante[]>(`/products/${prod.id}/variantes`)
      setVariantes(lista)
      const mapaStock: Record<string, string> = {}
      for (const v of lista) {
        mapaStock[v.codigoVariante] = String(v.stock)
      }
      setStockEdicion(mapaStock)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargandoVariantes(false)
    }
  }, [])

  useEffect(() => {
    void cargarDatos()
  }, [cargarDatos])

  const seleccionarProducto = (prod: Producto) => {
    setProductoSeleccionado(prod)
    setMensajeOk(null)
    void cargarVariantes(prod)
  }

  const abrirEditarProducto = (prod: Producto) => {
    setError(null)
    setMensajeOk(null)
    setProductoEditando(prod)
    setEditCategoriaId(String(prod.categoria?.id ?? ''))
    setEditGeneroId(String(prod.genero?.id ?? ''))
    setEditNombreProducto(prod.nombreProducto)
    setEditDescripcionProducto(prod.descripcionProducto)
  }

  const handleCrearProducto = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMensajeOk(null)
    if (!categoriaId || !generoId || !nombreProducto.trim()) {
      setError('Completa los campos obligatorios del producto')
      return
    }
    setCreandoProducto(true)
    try {
      const res = await api<string>('/products/create', {
        method: 'POST',
        body: JSON.stringify({
          categoriaId: Number(categoriaId),
          generoId: Number(generoId),
          nombreProducto: nombreProducto.trim(),
          descripcionProducto: descripcionProducto.trim(),
        }),
      })
      setMensajeOk(typeof res === 'string' && res ? res : 'Producto creado correctamente')
      setNombreProducto('')
      setDescripcionProducto('')
      setModalProducto(false)
      await cargarDatos()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCreandoProducto(false)
    }
  }

  const handleEditarProducto = async (e: FormEvent) => {
    e.preventDefault()
    if (!productoEditando) return
    setError(null)
    setMensajeOk(null)
    if (!editCategoriaId || !editGeneroId || !editNombreProducto.trim()) {
      setError('Completa los campos obligatorios del producto')
      return
    }
    setGuardandoProducto(true)
    try {
      const actualizado = await api<Producto>(`/products/${productoEditando.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          categoriaId: Number(editCategoriaId),
          generoId: Number(editGeneroId),
          nombreProducto: editNombreProducto.trim(),
          descripcionProducto: editDescripcionProducto.trim(),
        }),
      })
      setProductos((prev) => prev.map((p) => (p.id === actualizado.id ? actualizado : p)))
      if (productoSeleccionado?.id === actualizado.id) {
        setProductoSeleccionado(actualizado)
      }
      setProductoEditando(null)
      setMensajeOk('Producto actualizado correctamente')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setGuardandoProducto(false)
    }
  }

  const handleEliminarProducto = async (prod: Producto) => {
    setError(null)
    setMensajeOk(null)
    setEliminandoProducto(true)
    try {
      await api<void>(`/products/${prod.id}`, { method: 'DELETE' })
      setProductos((prev) => prev.filter((p) => p.id !== prod.id))
      if (productoSeleccionado?.id === prod.id) {
        setProductoSeleccionado(null)
        setVariantes([])
      }
      setMensajeOk(`Producto ${prod.codigoProducto} eliminado`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setEliminandoProducto(false)
      setProductoAEliminar(null)
    }
  }

  const revocarPreviews = (urls: [string | null, string | null, string | null]) => {
    for (const url of urls) {
      if (url) URL.revokeObjectURL(url)
    }
  }

  const cerrarEditarVariante = () => {
    revocarPreviews(editFotoPreviews)
    setEditFotoPreviews([null, null, null])
    setEditFotoFiles([null, null, null])
    setEditQuitarFotos([false, false, false])
    setVarianteEditando(null)
  }

  const abrirEditarVariante = (v: Variante) => {
    setError(null)
    setMensajeOk(null)
    revocarPreviews(editFotoPreviews)
    setVarianteEditando(v)
    setEditTallaVariante(v.talla)
    setEditColorVariante(v.color)
    setEditPrecioVariante(String(v.precio))
    setEditStockVariante(String(v.stock))
    setEditFotoFiles([null, null, null])
    setEditFotoPreviews([null, null, null])
    setEditQuitarFotos([false, false, false])
  }

  const handleCambioFotoEditar = (idx: 0 | 1 | 2, file: File | null) => {
    setEditFotoPreviews((prev) => {
      if (prev[idx]) URL.revokeObjectURL(prev[idx])
      const copia: [string | null, string | null, string | null] = [...prev]
      copia[idx] = file ? URL.createObjectURL(file) : null
      return copia
    })
    setEditFotoFiles((prev) => {
      const copia: [File | null, File | null, File | null] = [...prev]
      copia[idx] = file
      return copia
    })
    if (file) {
      setEditQuitarFotos((prev) => {
        const copia: [boolean, boolean, boolean] = [...prev]
        copia[idx] = false
        return copia
      })
    }
  }

  const handleQuitarFotoEditar = (idx: 0 | 1 | 2) => {
    setEditFotoPreviews((prev) => {
      if (prev[idx]) URL.revokeObjectURL(prev[idx])
      const copia: [string | null, string | null, string | null] = [...prev]
      copia[idx] = null
      return copia
    })
    setEditFotoFiles((prev) => {
      const copia: [File | null, File | null, File | null] = [...prev]
      copia[idx] = null
      return copia
    })
    setEditQuitarFotos((prev) => {
      const copia: [boolean, boolean, boolean] = [...prev]
      copia[idx] = true
      return copia
    })
  }

  const handleEditarVariante = async (e: FormEvent) => {
    e.preventDefault()
    if (!varianteEditando) return
    setError(null)
    setMensajeOk(null)

    const codigoViejo = varianteEditando.codigoVariante
    const tallaLimpia = editTallaVariante.trim()
    const colorLimpio = editColorVariante.trim()
    const precioNum = Number(editPrecioVariante)
    const stockNum = Number(editStockVariante)

    if (!tallaLimpia || !colorLimpio) {
      setError('La talla y el color son obligatorios')
      return
    }
    if (Number.isNaN(precioNum) || precioNum <= 0 || Number.isNaN(stockNum) || stockNum < 0) {
      setError('El precio debe ser mayor a 0 y el stock mayor o igual a 0')
      return
    }

    const fd = new FormData()
    fd.append('talla', tallaLimpia)
    fd.append('color', colorLimpio)
    fd.append('precio', String(precioNum))
    fd.append('stock', String(stockNum))
    if (editFotoFiles[0]) fd.append('foto1', editFotoFiles[0])
    if (editFotoFiles[1]) fd.append('foto2', editFotoFiles[1])
    if (editFotoFiles[2]) fd.append('foto3', editFotoFiles[2])
    if (editQuitarFotos[0]) fd.append('quitarFoto1', 'true')
    if (editQuitarFotos[1]) fd.append('quitarFoto2', 'true')
    if (editQuitarFotos[2]) fd.append('quitarFoto3', 'true')

    setGuardandoVariante(true)
    try {
      const actualizada = await api<Variante>(
        `/products/variante/${encodeURIComponent(codigoViejo)}`,
        {
          method: 'PUT',
          body: fd,
        }
      )
      setVariantes((prev) =>
        prev.map((v) => (v.codigoVariante === codigoViejo ? actualizada : v))
      )
      setStockEdicion((prev) => {
        const copia = { ...prev }
        delete copia[codigoViejo]
        copia[actualizada.codigoVariante] = String(actualizada.stock)
        return copia
      })
      cerrarEditarVariante()
      setMensajeOk(`Variante ${actualizada.codigoVariante} actualizada`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setGuardandoVariante(false)
    }
  }

  const handleGuardarStock = async (codigoVariante: string) => {
    setError(null)
    setMensajeOk(null)
    const valor = Number(stockEdicion[codigoVariante])
    if (Number.isNaN(valor) || valor < 0) {
      setError('El stock debe ser un número mayor o igual a 0')
      return
    }
    setGuardandoStock(codigoVariante)
    try {
      const actualizada = await api<Variante>(
        `/products/variante/${encodeURIComponent(codigoVariante)}/stock`,
        {
          method: 'PATCH',
          body: JSON.stringify({ stock: valor }),
        }
      )
      setVariantes((prev) =>
        prev.map((v) => (v.codigoVariante === codigoVariante ? actualizada : v))
      )
      setStockEdicion((prev) => ({
        ...prev,
        [codigoVariante]: String(actualizada.stock),
      }))
      setMensajeOk(`Stock actualizado para ${codigoVariante}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setGuardandoStock(null)
    }
  }

  const handleEliminarVariante = async (codigoVariante: string) => {
    setError(null)
    setMensajeOk(null)
    setEliminandoVariante(codigoVariante)
    try {
      await api<void>(`/products/variante/${encodeURIComponent(codigoVariante)}`, {
        method: 'DELETE',
      })
      setVariantes((prev) => prev.filter((v) => v.codigoVariante !== codigoVariante))
      setMensajeOk(`Variante ${codigoVariante} eliminada`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setEliminandoVariante(null)
      setConfirmandoEliminar(null)
    }
  }

  const handleCrearVariante = async (e: FormEvent) => {
    e.preventDefault()
    if (!productoSeleccionado) return
    setError(null)
    setMensajeOk(null)

    if (!talla.trim() || !color.trim() || stockVariante === '' || precioVariante === '') {
      setError('Completa talla, color, stock y precio')
      return
    }

    const fd = new FormData()
    fd.append('talla', talla.trim())
    fd.append('color', color.trim())
    fd.append('stock', String(Number(stockVariante)))
    fd.append('precio', String(Number(precioVariante)))
    if (foto1) fd.append('foto1', foto1)
    if (foto2) fd.append('foto2', foto2)
    if (foto3) fd.append('foto3', foto3)

    setCreandoVariante(true)
    try {
      await api<Variante>(
        `/products/${encodeURIComponent(productoSeleccionado.codigoProducto)}/variante`,
        {
          method: 'POST',
          body: fd,
        }
      )
      setTalla('')
      setColor('')
      setStockVariante('')
      setPrecioVariante('')
      setFoto1(null)
      setFoto2(null)
      setFoto3(null)
      setModalVariante(false)
      setMensajeOk('Variante agregada correctamente')
      await cargarVariantes(productoSeleccionado)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCreandoVariante(false)
    }
  }

  const opcionesCategorias = categorias.map((c) => ({ value: c.id, label: c.nombreCategoria }))
  const opcionesGeneros = generos.map((g) => ({ value: g.id, label: g.nombreGenero }))

  return (
    <div className="admin-stack">
      <Alert type="error" onClose={() => setError(null)}>{error}</Alert>
      <Alert type="ok" onClose={() => setMensajeOk(null)}>{mensajeOk}</Alert>

      <Card
        title="Productos"
        actions={
          <Can permiso="PRODUCTO_CREAR">
            <Button onClick={() => setModalProducto(true)}>
              <Plus size={18} strokeWidth={1.5} className="admin-icon" />
              Crear producto
            </Button>
          </Can>
        }
      >
        {cargando ? (
          <Loading text="Cargando productos..." />
        ) : productos.length === 0 ? (
          <EmptyState title="No hay productos registrados." />
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Categoría</th>
                  <th>Género</th>
                  <th>Descripción</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => {
                  const activo = productoSeleccionado?.id === p.id
                  return (
                    <tr key={p.id}>
                      <td><Badge>{p.codigoProducto}</Badge></td>
                      <td>{p.nombreProducto}</td>
                      <td>{p.categoria?.nombreCategoria}</td>
                      <td>{p.genero?.nombreGenero}</td>
                      <td className="muted">{p.descripcionProducto}</td>
                      <td>
                        <div className="admin-row-actions">
                          <Can permiso="PRODUCTO_VER">
                            <Button
                              size="sm"
                              variant={activo ? 'primary' : 'ghost'}
                              onClick={() => seleccionarProducto(p)}
                            >
                              <Layers size={18} strokeWidth={1.5} className="admin-icon" />
                              {activo ? 'Seleccionado' : 'Ver variantes'}
                            </Button>
                          </Can>
                          <Can permiso="PRODUCTO_CREAR">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => abrirEditarProducto(p)}
                            >
                              <Pencil size={18} strokeWidth={1.5} className="admin-icon" />
                              Editar
                            </Button>
                          </Can>
                          <Can permiso="PRODUCTO_CREAR">
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setProductoAEliminar(p)}
                            >
                              <Trash2 size={18} strokeWidth={1.5} className="admin-icon" />
                              Eliminar
                            </Button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {productoSeleccionado && (
        <Card
          title={`Variantes de ${productoSeleccionado.nombreProducto} (${productoSeleccionado.codigoProducto})`}
          subtitle="Gestiona el stock, edita precios o registra nuevas combinaciones de talla y color."
          actions={
            <Can permiso="PRODUCTO_CREAR">
              <Button onClick={() => setModalVariante(true)}>
                <Plus size={18} strokeWidth={1.5} className="admin-icon" />
                Agregar variante
              </Button>
            </Can>
          }
        >
          {cargandoVariantes ? (
            <Loading text="Cargando variantes..." />
          ) : variantes.length === 0 ? (
            <EmptyState title="Este producto aún no tiene variantes." />
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Foto</th>
                    <th>Código</th>
                    <th>Color</th>
                    <th>Talla</th>
                    <th>Precio</th>
                    <th>Estado</th>
                    <th>Stock</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {variantes.map((v) => (
                    <tr key={v.id}>
                      <td>
                        {v.foto1 ? (
                          <img
                            src={v.foto1}
                            alt={`${v.color} ${v.talla}`}
                            className="admin-var-thumb"
                          />
                        ) : (
                          <span className="muted">Sin foto</span>
                        )}
                      </td>
                      <td><Badge>{v.codigoVariante}</Badge></td>
                      <td>{v.color}</td>
                      <td>{v.talla}</td>
                      <td className="price">S/ {Number(v.precio).toFixed(2)}</td>
                      <td>
                        <Badge tone={v.estado && v.stock > 0 ? 'ok' : 'danger'}>
                          {v.estado && v.stock > 0 ? 'Activo' : 'Agotado'}
                        </Badge>
                      </td>
                      <td>
                        {soloStock ? (
                          <div className="admin-stock-row">
                            <Input
                              type="number"
                              min={0}
                              className="admin-stock-input"
                              value={stockEdicion[v.codigoVariante] ?? String(v.stock)}
                              onChange={(e) =>
                                setStockEdicion((prev) => ({
                                  ...prev,
                                  [v.codigoVariante]: e.target.value,
                                }))
                              }
                            />
                            <Can permiso="STOCK_ACTUALIZAR">
                              <Button
                                size="sm"
                                loading={guardandoStock === v.codigoVariante}
                                onClick={() => void handleGuardarStock(v.codigoVariante)}
                              >
                                Guardar
                              </Button>
                            </Can>
                          </div>
                        ) : (
                          v.stock
                        )}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <Can permiso="PRODUCTO_CREAR">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => abrirEditarVariante(v)}
                            >
                              <Pencil size={18} strokeWidth={1.5} className="admin-icon" />
                              Editar
                            </Button>
                          </Can>
                          <Can permiso="VARIANTE_ELIMINAR">
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setConfirmandoEliminar(v.codigoVariante)}
                            >
                              <Trash2 size={18} strokeWidth={1.5} className="admin-icon" />
                              Eliminar
                            </Button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Can permiso="PRODUCTO_CREAR">
        <Modal
          open={modalProducto}
          title="Crear producto"
          onClose={() => setModalProducto(false)}
        >
          <form onSubmit={handleCrearProducto}>
            <FormGrid cols={2}>
              <Select
                label="Categoría"
                value={categoriaId}
                onChange={(e) => setCategoriaId(e.target.value)}
                options={opcionesCategorias}
                required
              />
              <Select
                label="Género"
                value={generoId}
                onChange={(e) => setGeneroId(e.target.value)}
                options={opcionesGeneros}
                required
              />
              <Input
                label="Nombre"
                type="text"
                placeholder="Ej. Casaca Denim"
                value={nombreProducto}
                onChange={(e) => setNombreProducto(e.target.value)}
                required
              />
              <Input
                label="Descripción"
                type="text"
                placeholder="Descripción del producto"
                value={descripcionProducto}
                onChange={(e) => setDescripcionProducto(e.target.value)}
                required
              />
            </FormGrid>
            <div className="admin-form-actions">
              <Button variant="ghost" onClick={() => setModalProducto(false)}>
                Cancelar
              </Button>
              <Can permiso="PRODUCTO_CREAR">
                <Button type="submit" loading={creandoProducto}>
                  Crear producto
                </Button>
              </Can>
            </div>
          </form>
        </Modal>
      </Can>

      <Can permiso="PRODUCTO_CREAR">
        <Modal
          open={productoEditando !== null}
          title="Editar producto"
          subtitle={productoEditando ? productoEditando.codigoProducto : undefined}
          onClose={() => setProductoEditando(null)}
        >
          <form onSubmit={handleEditarProducto}>
            <FormGrid cols={2}>
              <Select
                label="Categoría"
                value={editCategoriaId}
                onChange={(e) => setEditCategoriaId(e.target.value)}
                options={opcionesCategorias}
                required
              />
              <Select
                label="Género"
                value={editGeneroId}
                onChange={(e) => setEditGeneroId(e.target.value)}
                options={opcionesGeneros}
                required
              />
            </FormGrid>
            <FormGrid cols={1}>
              <Input
                label="Nombre"
                type="text"
                value={editNombreProducto}
                onChange={(e) => setEditNombreProducto(e.target.value)}
                required
              />
              <Textarea
                label="Descripción"
                value={editDescripcionProducto}
                onChange={(e) => setEditDescripcionProducto(e.target.value)}
                required
              />
            </FormGrid>
            <div className="admin-form-actions">
              <Button variant="ghost" onClick={() => setProductoEditando(null)}>
                Cancelar
              </Button>
              <Can permiso="PRODUCTO_CREAR">
                <Button type="submit" loading={guardandoProducto}>
                  Guardar cambios
                </Button>
              </Can>
            </div>
          </form>
        </Modal>
      </Can>

      <Can permiso="PRODUCTO_CREAR">
        <Modal
          open={modalVariante}
          title="Agregar variante"
          subtitle={
            productoSeleccionado
              ? `${productoSeleccionado.nombreProducto} (${productoSeleccionado.codigoProducto})`
              : undefined
          }
          onClose={() => setModalVariante(false)}
        >
          <form onSubmit={handleCrearVariante}>
            <FormGrid cols={2}>
              <Input
                label="Talla"
                type="text"
                placeholder="Ej. S, M, L"
                value={talla}
                onChange={(e) => setTalla(e.target.value)}
                required
              />
              <Input
                label="Color"
                type="text"
                placeholder="Ej. Negro"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                required
              />
              <Input
                label="Stock"
                type="number"
                min={0}
                placeholder="0"
                value={stockVariante}
                onChange={(e) => setStockVariante(e.target.value)}
                required
              />
              <Input
                label="Precio (S/)"
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
                value={precioVariante}
                onChange={(e) => setPrecioVariante(e.target.value)}
                required
              />
              <Input
                label="Foto 1 (opcional)"
                type="file"
                accept="image/*"
                onChange={(e) => setFoto1(e.target.files?.[0] ?? null)}
              />
              <Input
                label="Foto 2 (opcional)"
                type="file"
                accept="image/*"
                onChange={(e) => setFoto2(e.target.files?.[0] ?? null)}
              />
              <Input
                label="Foto 3 (opcional)"
                type="file"
                accept="image/*"
                onChange={(e) => setFoto3(e.target.files?.[0] ?? null)}
              />
            </FormGrid>
            <div className="admin-form-actions">
              <Button variant="ghost" onClick={() => setModalVariante(false)}>
                Cancelar
              </Button>
              <Can permiso="PRODUCTO_CREAR">
                <Button type="submit" loading={creandoVariante}>
                  Agregar variante
                </Button>
              </Can>
            </div>
          </form>
        </Modal>
      </Can>

      <Can permiso="PRODUCTO_CREAR">
        <Modal
          open={varianteEditando !== null}
          title="Editar variante"
          size="lg"
          subtitle={
            varianteEditando
              ? `${varianteEditando.codigoVariante} — ${varianteEditando.color} / ${varianteEditando.talla}`
              : undefined
          }
          onClose={cerrarEditarVariante}
        >
          <form onSubmit={handleEditarVariante}>
            <Alert type="error" onClose={() => setError(null)}>{error}</Alert>
            <FormGrid cols={2}>
              <Input
                label="Talla"
                type="text"
                value={editTallaVariante}
                onChange={(e) => setEditTallaVariante(e.target.value)}
                hint="Cambiar talla o color cambia el código de la variante"
                required
              />
              <Input
                label="Color"
                type="text"
                value={editColorVariante}
                onChange={(e) => setEditColorVariante(e.target.value)}
                hint="Cambiar talla o color cambia el código de la variante"
                required
              />
              <Input
                label="Precio (S/)"
                type="number"
                min={0.01}
                step="0.01"
                value={editPrecioVariante}
                onChange={(e) => setEditPrecioVariante(e.target.value)}
                required
              />
              <Input
                label="Stock"
                type="number"
                min={0}
                value={editStockVariante}
                onChange={(e) => setEditStockVariante(e.target.value)}
                required
              />
            </FormGrid>

            <div className="admin-fotos-grid">
              {([0, 1, 2] as const).map((idx) => {
                const nro = idx + 1
                const fotoActual =
                  idx === 0
                    ? varianteEditando?.foto1
                    : idx === 1
                      ? varianteEditando?.foto2
                      : varianteEditando?.foto3
                const preview = editFotoPreviews[idx]
                const quitada = editQuitarFotos[idx]
                const imagenMostrada = preview ?? (!quitada ? (fotoActual ?? null) : null)

                return (
                  <div key={nro} className="admin-foto-slot">
                    <div className="admin-foto-preview-box">
                      {imagenMostrada ? (
                        <img
                          src={imagenMostrada}
                          alt={`Foto ${nro}`}
                          className="admin-foto-preview"
                        />
                      ) : (
                        <div className="admin-foto-empty">
                          <ImageOff size={20} strokeWidth={1.5} className="admin-icon-muted" />
                          <span className="muted">Sin foto</span>
                        </div>
                      )}
                    </div>
                    <Input
                      key={`${varianteEditando?.codigoVariante ?? 'v'}-${nro}-${quitada ? 'q' : 'a'}`}
                      label={`Foto ${nro}`}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleCambioFotoEditar(idx, e.target.files?.[0] ?? null)}
                    />
                    <Can permiso="PRODUCTO_CREAR">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleQuitarFotoEditar(idx)}
                      >
                        <Trash2 size={18} strokeWidth={1.5} className="admin-icon" />
                        Quitar
                      </Button>
                    </Can>
                  </div>
                )
              })}
            </div>

            <div className="admin-form-actions">
              <Button variant="ghost" onClick={cerrarEditarVariante}>
                Cancelar
              </Button>
              <Can permiso="PRODUCTO_CREAR">
                <Button type="submit" loading={guardandoVariante}>
                  <Save size={18} strokeWidth={1.5} className="admin-icon" />
                  Guardar cambios
                </Button>
              </Can>
            </div>
          </form>
        </Modal>
      </Can>

      <ConfirmModal
        open={productoAEliminar !== null}
        title="Eliminar producto"
        message={
          productoAEliminar
            ? `¿Confirmas eliminar el producto ${productoAEliminar.nombreProducto} (${productoAEliminar.codigoProducto})?`
            : ''
        }
        confirmText="Eliminar"
        danger
        loading={eliminandoProducto}
        onConfirm={() => {
          if (productoAEliminar) void handleEliminarProducto(productoAEliminar)
        }}
        onClose={() => {
          if (!eliminandoProducto) setProductoAEliminar(null)
        }}
      />

      <ConfirmModal
        open={confirmandoEliminar !== null}
        title="Eliminar variante"
        message={`¿Confirmas eliminar la variante ${confirmandoEliminar ?? ''}?`}
        confirmText="Eliminar"
        danger
        loading={eliminandoVariante !== null}
        onConfirm={() => {
          if (confirmandoEliminar) void handleEliminarVariante(confirmandoEliminar)
        }}
        onClose={() => {
          if (!eliminandoVariante) setConfirmandoEliminar(null)
        }}
      />
    </div>
  )
}
