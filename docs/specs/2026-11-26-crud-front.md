# Spec: conectar el front al CRUD nuevo y a los filtros del backend

Backend ya hecho y probado. Seguir usando el kit `src/components/ui` (spec `2026-11-26-ui-kit-global.md`, mismas reglas: cero `style={{}}`, nada de clases sueltas, `ConfirmModal` para lo destructivo, todo botón de acción dentro de `<Can>`, TS estricto sin `any`, texto en español, sin librerías nuevas). No editar `src/lib/*`, `src/components/ui/*`, `src/components/Can.tsx`.

Errores: `err instanceof ApiError ? err.message : 'Error inesperado'` en `<Alert>`. El backend manda mensajes listos para mostrar (p. ej. 409 "No se puede eliminar: el producto tiene ventas registradas").

## Endpoints nuevos (prefijo `/api/v1` lo pone `api()`)
| Método | Ruta | Body | Respuesta | Permiso (`<Can>`) |
|---|---|---|---|---|
| GET | `/products/lista?categoriaId=&generoId=&q=` (los 3 opcionales; omitir el parámetro si está vacío) | – | `Producto[]` | público |
| GET | `/products/{id}` | – | `Producto` | público |
| PUT | `/products/{id}` | `{categoriaId, generoId, nombreProducto, descripcionProducto}` | `Producto` | PRODUCTO_CREAR |
| DELETE | `/products/{id}` | – | 204 vacío (409 si tiene ventas) | PRODUCTO_CREAR |
| GET | `/products/variante/{codigo}` | – | `Variante` | público |
| PUT | `/products/variante/{codigo}` | `{precio: number > 0, stock: number >= 0}` | `Variante` | PRODUCTO_CREAR |
| DELETE | `/metodo-pago/{id}` | – | 204 vacío (409 si ya se usó en un pedido; 404 si no es del usuario) | METODO_PAGO_GESTIONAR |

Talla y color NO se editan (forman el código de la variante). El código del producto tampoco.

## Reparto
**g-front (Gemini 3.8)**: solo `src/pages/Catalogo.tsx` y `src/pages/Carrito.tsx` (y `src/index.css` si hace falta una clase).
- Catálogo: quitar el filtrado en memoria (`productosFiltrados`). Los filtros categoría y género + un `Input` de búsqueda "Buscar" (texto `q`) piden `/products/lista` con `URLSearchParams` (solo parámetros con valor). Búsqueda con debounce de 300 ms (`setTimeout` en `useEffect`). Categorías y géneros se cargan una sola vez. Mientras recarga → `Loading`; sin resultados → `EmptyState` con botón "Limpiar filtros" que resetea los tres.
- Carrito: en la lista de métodos de pago del usuario, botón "Eliminar" (`Button variant="ghost" size="sm"`, dentro de `<Can permiso="METODO_PAGO_GESTIONAR">`) → `ConfirmModal danger` → `DELETE /metodo-pago/{id}` → quitarlo de la lista (si era el seleccionado, deseleccionar). Error 409 se muestra en `Alert`.

**g-front-2 (Gemini 4 Argon)**: solo `src/pages/admin/Productos.tsx` (y `src/pages/admin/admin.css`).
- Tabla de productos: por fila, botones "Editar" y "Eliminar" dentro de `<Can permiso="PRODUCTO_CREAR">`.
  - Editar → `Modal` con `Select` categoría, `Select` género, `Input` nombre, `Textarea` descripción precargados → `PUT /products/{id}` → reemplazar la fila con la respuesta.
  - Eliminar → `ConfirmModal danger` → `DELETE /products/{id}` → quitar la fila; si era el producto seleccionado, limpiar variantes. 409 → `Alert`.
- Tabla de variantes: reemplazar el "input stock + Guardar" por un botón "Editar" (dentro de `<Can permiso="PRODUCTO_CREAR">`) que abre `Modal` con `Input type=number` precio (step 0.01) y stock → `PUT /products/variante/{codigo}` → reemplazar la fila. Mantener un acceso rápido de stock solo si el usuario tiene `STOCK_ACTUALIZAR` pero NO `PRODUCTO_CREAR` (usar `useAuth().puede`), con el PATCH actual. Eliminar variante sigue igual (ya usa `ConfirmModal`); su 409 se muestra en `Alert`.

## Verificación
`cd web && npx tsc -b && npx vite build` sin errores; `grep -rn "style={{" src/pages` vacío. Claude revisa los archivos y prueba en el navegador.
