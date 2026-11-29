# Endpoints por rol

Prefijo de todas las rutas: `/api/v1`. Autenticación con `Authorization: Bearer <token>` (se obtiene en `POST /auth/signIn`).

El backend no revisa el **rol**, revisa el **permiso**. Cada rol trae permisos iniciales (`entity/Role.java`), pero un admin puede cambiarlos desde el módulo Permisos, por rol o por usuario. La tabla de abajo muestra lo que puede hacer cada rol **con sus permisos iniciales**.

## Roles y permisos iniciales

| Permiso | Qué permite | USER | MANAGER | ADMIN |
|---|---|:-:|:-:|:-:|
| `PEDIDO_CREAR` | Comprar (confirmar pedido) | ✅ | ✅ | ✅ |
| `PEDIDO_VER` | Ver Mis pedidos | ✅ | ✅ | ✅ |
| `PEDIDO_VER_TODOS` | Ver el módulo Pedidos (todos los pedidos) | ❌ | ✅ | ✅ |
| `PEDIDO_APROBAR` | Aprobar o rechazar pedidos (rechazar exige motivo y devuelve el stock) | ❌ | ❌ | ✅ |
| `SEDE_GESTIONAR` | Ver el módulo Sedes y gestionar las sedes | ❌ | ❌ | ✅ |
| `METODO_PAGO_GESTIONAR` | Agregar y eliminar métodos de pago | ✅ | ✅ | ✅ |
| `PRODUCTO_VER` | Ver el módulo Productos del panel (solo front) | — | ✅ | ✅ |
| `PRODUCTO_CREAR` | Crear, editar y eliminar productos y variantes | — | ✅ | ✅ |
| `STOCK_ACTUALIZAR` | Cambiar el stock | — | ✅ | ✅ |
| `VARIANTE_ELIMINAR` | Eliminar variantes | — | — | ✅ |
| `USUARIO_LISTAR` | Ver el módulo Usuarios | — | — | ✅ |
| `ADMIN_CREAR` | Crear administradores | — | — | ✅ |
| `PERMISOS_GESTIONAR` | Ver el módulo Permisos y cambiar permisos | — | — | ✅ |

## Público (sin token)

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/auth/signUser` | Registrarse como cliente (rol USER) |
| POST | `/auth/signIn` | Iniciar sesión, devuelve el token |
| POST | `/auth/signAdmin` | Crear admin. Libre solo si aún no existe ningún admin; después exige `ADMIN_CREAR` |
| GET | `/products/lista?categoriaId=&generoId=&q=` | Catálogo con filtros opcionales |
| GET | `/products/{id}` | Detalle de producto |
| GET | `/products/{idProductoBase}/variantes` | Variantes (talla/color) de un producto |
| GET | `/products/variante/{codigo}` | Variante por código de barras |
| GET | `/products/categorias` | Lista de categorías |
| GET | `/products/generos` | Lista de géneros |
| GET | `/key/generate` | Genera una clave HS512 (utilidad de desarrollo) |
| POST | `/chat` | Chat de stock: `{mensaje, historial}` → `{respuesta, productos, conIa}`. Máx. 10 mensajes/min por IP (429) |

## USER — cliente de la tienda

Todo lo público, más:

| Método | Ruta | Permiso |
|---|---|---|
| GET | `/cuenta/me` | cualquier usuario logueado |
| POST | `/orders/crear-pedido` | `PEDIDO_CREAR` — exige `metodoSeleccionado` y `direccionId`; el total incluye el envío |
| GET/POST | `/direcciones` | `PEDIDO_CREAR` (solo las suyas) |
| DELETE | `/direcciones/{id}` | `PEDIDO_CREAR` (solo las suyas) |
| GET | `/direcciones/{id}/envio?subtotal=` | `PEDIDO_CREAR` — sede más cercana, km, costo y tiempo (reglas en `docs/specs/2026-11-28-sedes-envio.md`) |
| GET/POST | `/sedes` | `SEDE_GESTIONAR` |
| PUT/DELETE | `/sedes/{id}` | `SEDE_GESTIONAR` (DELETE solo la desactiva) |
| GET | `/orders/todos` | `PEDIDO_VER_TODOS` |
| PATCH | `/orders/{id}/revision` | `PEDIDO_APROBAR` — body `{"aprobado":false,"motivo":"10 a 500 caracteres"}` |
| POST | `/orders/pagar-mp` | `PEDIDO_CREAR` — crea el pedido pendiente y devuelve `mpInitPoint` (link de Mercado Pago) |
| POST | `/orders/pagar-tarjeta` | `PEDIDO_CREAR` — pago con tarjeta dentro de la tienda (token del Card Payment Brick); 402 si la tarjeta se rechaza |
| POST | `/orders/{id}/mp-confirmar?paymentId=` | `PEDIDO_CREAR` (solo los suyos) — consulta el pago a MP y aprueba si cuadra |
| POST | `/mp/webhook` | público — aviso de Mercado Pago; el pago se re-consulta a MP |
| GET | `/orders/**` | `PEDIDO_VER` |
| GET | `/metodo-pago/medios` | `METODO_PAGO_GESTIONAR` |
| GET | `/metodo-pago` | `METODO_PAGO_GESTIONAR` (solo los suyos) |
| POST | `/metodo-pago` | `METODO_PAGO_GESTIONAR` — tarjeta/cuenta se guarda como `•••• 1234`; Yape/Plin exige celular de 9 dígitos |
| DELETE | `/metodo-pago/{id}` | `METODO_PAGO_GESTIONAR` (solo los suyos) |

## MANAGER — gestiona el catálogo

Todo lo de USER, más:

| Método | Ruta | Permiso |
|---|---|---|
| POST | `/products/create` | `PRODUCTO_CREAR` |
| PUT | `/products/{id}` | `PRODUCTO_CREAR` |
| DELETE | `/products/{id}` | `PRODUCTO_CREAR` (409 si el producto tiene ventas) |
| POST | `/products/{id}/variante` | `PRODUCTO_CREAR` |
| PUT | `/products/variante/{codigo}` | `PRODUCTO_CREAR` |
| PATCH | `/products/variante/{codigo}/stock` | `STOCK_ACTUALIZAR` |

## ADMIN — todo

Todo lo de MANAGER, más:

| Método | Ruta | Permiso |
|---|---|---|
| DELETE | `/products/variante/{codigo}` | `VARIANTE_ELIMINAR` |
| GET | `/admin/users` | `USUARIO_LISTAR` |
| POST | `/auth/signAdmin` | `ADMIN_CREAR` |
| GET | `/admin/permisos/catalogo` | `PERMISOS_GESTIONAR` |
| GET | `/admin/roles` | `PERMISOS_GESTIONAR` |
| PUT | `/admin/roles/{idRol}/permisos` | `PERMISOS_GESTIONAR` (el rol ADMIN no puede perder este permiso) |
| GET | `/admin/users/{idUser}/permisos` | `PERMISOS_GESTIONAR` |
| GET | `/admin/permisos/{codigo}/asignaciones` | `PERMISOS_GESTIONAR` (roles y usuarios de un permiso) |
| PUT | `/admin/users/{idUser}/permisos/{codigo}` | `PERMISOS_GESTIONAR` (body `{estado: rol|permitir|denegar}`) |
| PUT | `/admin/users/{idUser}/permisos` | `PERMISOS_GESTIONAR` (permisos extra / denegados del usuario) |
| PUT | `/admin/users/{idUser}/roles` | `PERMISOS_GESTIONAR` |

## Errores

- `401`: falta el token o venció.
- `403`: el usuario no tiene el permiso.
- `409` y otros: el backend manda un mensaje listo para mostrar en el front.

Fuente de verdad: `api/src/main/java/com/example/api/configuration/SecurityConfig.java` y `entity/Role.java`. Si se agrega un endpoint, actualizar este archivo.
