// Tipos que devuelve el backend (Spring). No inventar campos.
export type Permiso =
  | 'PEDIDO_CREAR' | 'PEDIDO_VER' | 'PEDIDO_VER_TODOS' | 'PEDIDO_APROBAR' | 'METODO_PAGO_GESTIONAR'
  | 'PRODUCTO_VER' | 'PRODUCTO_CREAR' | 'STOCK_ACTUALIZAR' | 'VARIANTE_ELIMINAR'
  | 'USUARIO_LISTAR' | 'ADMIN_CREAR' | 'SEDE_GESTIONAR'
  | 'PERMISOS_GESTIONAR'

export interface PermisoInfo {
  codigo: string
  modulo: string
  descripcion: string
}

export interface RolAdmin {
  idRol: number
  nombreRol: string
  permisos: string[]
}

export interface PermisosUsuario {
  idUser: number
  email: string
  nombreCompleto: string
  roles: string[]
  permisosRol: string[]
  extra: string[]
  denegados: string[]
  efectivos: string[]
}

export interface Me { email: string; nombreCompleto: string; roles: string[]; permisos: Permiso[] }
export interface Categoria { id: number; nombreCategoria: string }
export interface Genero { id: number; nombreGenero: string }
const GENEROS: Record<string, string> = { M: 'Mujer', U: 'Unisex', V: 'Varón' }
/** En BD el género viene como código: M = Mujer, U = Unisex, V = Varón. */
export const etiquetaGenero = (g?: Genero | null) => (g ? GENEROS[g.nombreGenero?.trim().toUpperCase()] ?? g.nombreGenero : '')
export interface Producto {
  id: number; codigoProducto: string; nombreProducto: string; descripcionProducto: string
  categoria: Categoria; genero: Genero
}
export interface Variante {
  id: number; codigoVariante: string; barras: string; talla: string; color: string
  stock: number; precio: number; estado: boolean
  foto1: string | null; foto2: string | null; foto3: string | null
  tipoProducto: Producto
}
export interface MedioPago { id: number; nombreMedio: string; imagenMedio: string | null }
export interface MetodoPago { id: number; medioPago: MedioPago; datosPago: string }
export interface DetalleVenta { id: number; varianteProducto: Variante; precioUnitario: number; productoCantidad: number; precioTotal: number }
export interface Venta {
  idVenta: string; detalleVentas: DetalleVenta[]; ventaTotal: number
  pago: { id: number; monto: number; metodo: MetodoPago | null }; fechaCreacion: string; aprobado: boolean | null
  cancelado: boolean | null
  motivoRechazo: string | null; fechaRevision: string | null; revisadoPor: string | null
  // Entrega (ventaTotal ya incluye costoEnvio). Null en pedidos anteriores a las sedes
  direccionEntrega: string | null; referenciaEntrega: string | null
  latitudEntrega: number | null; longitudEntrega: number | null
  sede: Sede | null; distanciaKm: number | null; costoEnvio: number | null
  minutosMin: number | null; minutosMax: number | null
  // Mercado Pago: pago.metodo es null. mpInitPoint = link para pagar/reintentar
  mpPreferenceId: string | null; mpInitPoint: string | null; mpPaymentId: string | null
  mpEstado: 'approved' | 'pending' | 'in_process' | 'rejected' | 'monto_distinto' | string | null
}
export interface Sede { id: number; nombre: string; direccion: string; latitud: number; longitud: number; activa: boolean }
export interface Direccion {
  id: number; etiqueta: string; direccion: string; distrito: string | null; referencia: string | null
  latitud: number; longitud: number
}
export interface CotizacionEnvio { sede: Sede; distanciaKm: number; costoEnvio: number; minutosMin: number; minutosMax: number }
export interface PedidoAdmin { pedido: Venta; cliente: string | null; email: string | null }
export interface UsuarioAdmin { idUser: number; documento: string; nombreCompleto: string; email: string; roles: { idRol: number; nombreRol: string; permisos: string[] }[] }

export interface ChatMensaje { rol: 'user' | 'model'; texto: string }
export interface ProductoChat {
  idProducto: number; nombre: string; categoria: string | null; codigoVariante: string
  talla: string; color: string; precio: number; stock: number; foto: string | null
}
export interface ChatResponse { respuesta: string; productos: ProductoChat[]; conIa: boolean }


export type EstadoPermisoUsuario = 'rol' | 'permitir' | 'denegar'
export interface UsuarioAsignado { idUser: number; nombreCompleto: string; email: string; roles: string[]; porRol: boolean; estado: EstadoPermisoUsuario; tiene: boolean }
export interface AsignacionesPermiso { codigo: string; rolesConPermiso: RolAdmin[]; usuarios: UsuarioAsignado[] }
