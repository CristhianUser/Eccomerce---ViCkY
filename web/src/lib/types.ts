// Tipos que devuelve el backend (Spring). No inventar campos.
export type Permiso =
  | 'PEDIDO_CREAR' | 'PEDIDO_VER' | 'METODO_PAGO_GESTIONAR'
  | 'PRODUCTO_VER' | 'PRODUCTO_CREAR' | 'STOCK_ACTUALIZAR' | 'VARIANTE_ELIMINAR'
  | 'USUARIO_LISTAR' | 'ADMIN_CREAR'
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
  pago: { id: number; monto: number; metodo: MetodoPago }; fechaCreacion: string; aprobado: boolean | null
}
export interface UsuarioAdmin { idUser: number; documento: string; nombreCompleto: string; email: string; roles: { idRol: number; nombreRol: string; permisos: string[] }[] }
