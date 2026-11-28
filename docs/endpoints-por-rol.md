# Endpoints por rol

Prefijo de todas las rutas: `/api/v1`. Autenticación con `Authorization: Bearer <token>` (se obtiene en `POST /auth/signIn`).

El backend no revisa el **rol**, revisa el **permiso**. Cada rol trae permisos iniciales (`entity/Role.java`), pero un admin puede cambiarlos desde el módulo Permisos, por rol o por usuario. La tabla de abajo muestra lo que puede hacer cada rol **con sus permisos iniciales**.

## Roles y permisos iniciales

| Permiso | Qué permite | USER | MANAGER | ADMIN |
|---|---|:-:|:-:|:-:|
| `PEDIDO_CREAR` | Comprar (confirmar pedido) | ✅ | ✅ | ✅ |
| `PEDIDO_VER` | Ver Mis pedidos | ✅ | ✅ | ✅ |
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

## USER — cliente de la tienda

Todo lo público, más:

| Método | Ruta | Permiso |
|---|---|---|
| GET | `/cuenta/me` | cualquier usuario logueado |
| POST | `/orders/crear-pedido` | `PEDIDO_CREAR` |
| GET | `/orders/**` | `PEDIDO_VER` |
| GET | `/metodo-pago/medios` | `METODO_PAGO_GESTIONAR` |
| GET | `/metodo-pago` | `METODO_PAGO_GESTIONAR` (solo los suyos) |
| POST | `/metodo-pago` | `METODO_PAGO_GESTIONAR` |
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
| PUT | `/admin/users/{idUser}/permisos` | `PERMISOS_GESTIONAR` (permisos extra / denegados del usuario) |
| PUT | `/admin/users/{idUser}/roles` | `PERMISOS_GESTIONAR` |

## Errores

- `401`: falta el token o venció.
- `403`: el usuario no tiene el permiso.
- `409` y otros: el backend manda un mensaje listo para mostrar en el front.

Fuente de verdad: `api/src/main/java/com/example/api/configuration/SecurityConfig.java` y `entity/Role.java`. Si se agrega un endpoint, actualizar este archivo.
