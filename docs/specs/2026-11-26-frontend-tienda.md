# Spec: frontend tienda Vicky (React 19 + Vite + react-router-dom 7)

Carpeta: `web/`. Ya existen (NO editar, solo usar):
- `src/lib/api.ts`: `api<T>(path, options)` antepone `/api/v1`, pone el token y lanza `ApiError(status, message)` con el mensaje del backend.
- `src/lib/types.ts`: tipos del backend (Me, Producto, Variante, MetodoPago, Venta, UsuarioAdmin, Permiso…).
- `src/lib/auth.tsx`: `AuthProvider`, `useAuth()` → `{ me, cargando, login, logout, puede(permiso) }`.
- `src/components/Can.tsx`: `<Can permiso="X">…</Can>` oculta lo que el usuario no puede hacer.

Reglas: TypeScript estricto, sin `any`. Sin librerías nuevas (no Tailwind, no UI kits). Todo texto en español. Errores con `err instanceof ApiError ? err.message : 'Error inesperado'` en `.alert-error`. Botones de acción **siempre** envueltos en `<Can>`.

## Endpoints (prefijo `/api/v1`, lo pone `api()`)
| Método | Ruta | Body | Respuesta | Permiso |
|---|---|---|---|---|
| POST | /auth/signIn | {email,password} | {token,refreshToken} | público |
| POST | /auth/signUser | {numDoc (DNI 8 dígitos), email, password} | Usuario | público |
| POST | /auth/signAdmin | igual | Usuario | ADMIN_CREAR (el primer admin es libre) |
| GET | /cuenta/me | – | Me | logueado |
| GET | /products/lista | – | Producto[] | público |
| GET | /products/{idProducto:number}/variantes | – | Variante[] | público |
| GET | /products/categorias · /products/generos | – | Categoria[] · Genero[] | público |
| POST | /products/create | {categoriaId, generoId, nombreProducto, descripcionProducto} | string "…: CODIGO" | PRODUCTO_CREAR |
| POST | /products/{codigoProducto}/variante | **FormData**: talla, color, stock, precio, foto1?, foto2?, foto3? | Variante | PRODUCTO_CREAR |
| PATCH | /products/variante/{codigoVariante}/stock | {stock} | Variante | STOCK_ACTUALIZAR |
| DELETE | /products/variante/{codigoVariante} | – | vacío | VARIANTE_ELIMINAR |
| GET | /metodo-pago/medios | – | MedioPago[] | METODO_PAGO_GESTIONAR |
| GET | /metodo-pago | – | MetodoPago[] (del usuario) | METODO_PAGO_GESTIONAR |
| POST | /metodo-pago | {idMedio, datosPago} | MetodoPago | METODO_PAGO_GESTIONAR |
| POST | /orders/crear-pedido | {metodoSeleccionado, items:[{codigoVariante, cantidadVariante}]} | Venta | PEDIDO_CREAR |
| GET | /orders/mis-pedidos | – | Venta[] | PEDIDO_CREAR |
| GET | /admin/users | – | UsuarioAdmin[] | USUARIO_LISTAR |

Errores del backend: `{status, mensaje}` (ej. 409 "Stock insuficiente para X (disponible: 2)").
Variante con `estado=false` o `stock=0` → "Agotado", no se puede agregar al carrito. La cantidad en el carrito nunca supera `stock`.

## Clases CSS globales (las define g-front en `src/index.css`, las usan todos)
`.container .btn .btn-primary .btn-danger .btn-ghost .input .card .grid .badge .alert-error .alert-ok .table .tabs .tab .tab-active .muted .price`
Estética: tienda de moda, limpia y editorial (tipografía grande en títulos, mucho blanco, acento único, fotos protagonistas, modo claro). Responsive (móvil primero).

## Reparto (archivos distintos, nadie toca los del otro)
**g-front (Gemini 3.8)**: `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/lib/cart.tsx`, `src/pages/Catalogo.tsx`, `src/pages/Carrito.tsx`, `src/pages/Login.tsx`, `src/pages/Registro.tsx`, `src/pages/MisPedidos.tsx`, `src/components/Header.tsx`.
- main: `BrowserRouter` > `AuthProvider` > `CartProvider` > `App`.
- Rutas: `/` Catálogo, `/carrito`, `/login`, `/registro`, `/mis-pedidos`, `/admin/*` → `import AdminPage from './pages/admin/AdminPage'` (lo hace g-front-2).
- Header: logo "Vicky", Catálogo, Carrito (con contador), Mis pedidos (`<Can permiso="PEDIDO_CREAR">`), Admin (`<Can permiso="PRODUCTO_CREAR">`), login/logout y nombre de `me`.
- cart.tsx: `CartProvider`, `useCart()` → `{ items, agregar(variante, cantidad), quitar(codigo), cambiarCantidad(codigo, n), vaciar, total }`, guardado en localStorage (`vicky_cart`). Item = `{ variante: Variante, cantidad: number }`.
- Catálogo: carga productos y sus variantes; filtro por categoría y género; tarjeta con foto1 (placeholder si null), nombre, precio desde, selector color/talla, stock, botón Agregar.
- Carrito: lista, cantidades, total; si no hay login → enlace a /login; lista/agrega métodos de pago; "Confirmar pedido" → crear-pedido; al éxito vaciar carrito y mostrar `.alert-ok` con `idVenta`.
- Login/Registro: formularios; tras login ir a `/`.
- MisPedidos: tabla con fecha, id, total, items.

**g-front-2 (Gemini 4 Argon)**: solo `src/pages/admin/AdminPage.tsx` (export default), `src/pages/admin/Productos.tsx`, `src/pages/admin/Usuarios.tsx`.
- AdminPage: tabs "Productos" (si PRODUCTO_CREAR) y "Usuarios" (si USUARIO_LISTAR); si no tiene ninguno → mensaje "Sin acceso".
- Productos: form crear producto (categoría, género, nombre, descripción); tabla de productos; al elegir uno, tabla de variantes con: input stock + "Guardar" (`<Can STOCK_ACTUALIZAR>`), "Eliminar" (`<Can VARIANTE_ELIMINAR>`, confirmar con un estado en la UI, NO `window.confirm`); form "Agregar variante" con fotos (FormData) bajo `<Can PRODUCTO_CREAR>`.
- Usuarios: tabla (nombre, email, documento, roles); form "Crear administrador" bajo `<Can ADMIN_CREAR>`.

## Verificación
`cd web && npx tsc -b && npx vite build` sin errores. Claude revisa el `git diff` y prueba en el navegador.
