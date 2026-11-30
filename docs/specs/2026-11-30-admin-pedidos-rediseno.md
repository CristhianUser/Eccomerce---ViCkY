# Rediseño de Admin → Pedidos (solo frontend)

## Objetivo
La tabla actual tiene 9 columnas y la columna "Entrega" ocupa 8 líneas: es difícil de leer.
Pasar a: tarjetas de resumen arriba + lista de filas compactas de una línea, con detalle desplegable.
Referencia visual: estilo "Reports" (tarjetas KPI arriba, filas redondeadas grises de una línea con `>` a la izquierda y `⋯` a la derecha).
Mantener la paleta y tipografía de Vicky (variables de `web/src/index.css`: `--bg`, `--surface`, `--bg-subtle`, `--text`, `--text-muted`, `--border`, `--accent` naranja, `--font-display`, `--font-sans`). NADA de violeta.

## Archivos que se pueden editar
- `web/src/pages/admin/Pedidos.tsx`
- `web/src/pages/admin/admin.css` (clases nuevas con prefijo `admin-ped-`)
- `web/src/components/ui/index.tsx` y `web/src/components/ui/ui.css` SOLO para agregar un componente global `StatCard` (regla del proyecto: lo reutilizable va al global).

## NO tocar
- Backend, `lib/api.ts`, `lib/types.ts`, otras páginas.
- La lógica existente: carga `api<PedidoAdmin[]>('/orders/todos')`, búsqueda, aprobar/rechazar con `/orders/{id}/revision`, modales (`Modal`, `ConfirmModal`), `renderMpBadge`, `formatearFecha`. Se reorganiza la vista, no el comportamiento.

## Diseño
1. **StatCard (global)**: `StatCard({ label, value, hint?, highlight?, active?, onClick? })`. Tarjeta con label chico arriba, valor grande (`--font-display`). `highlight` = fondo `--text` (negro) y texto blanco (como la tarjeta "earned" de la referencia). `active` = borde `--accent`. Si tiene `onClick` es un `<button>` accesible.
2. **Fila de 4 StatCards** arriba (grid responsive, 4 → 2 → 1 columnas):
   - "Vendido este mes" (highlight): suma de `pedido.ventaTotal` de los pedidos con `aprobado === true` y `fechaCreacion` en el mes actual, formato `S/ 1,234.50`. Hint: "N pedidos aprobados".
   - "Pendientes", "Aprobados", "Rechazados": conteos (los mismos que hoy tienen las pestañas). Al hacer clic cambian el filtro (`setTab`) y la tarjeta activa se marca con `active`.
   - Quitar las pestañas actuales; agregar un enlace/botón chico "Ver todos (N)" junto al buscador para `tab = 'todos'`.
3. **Lista de pedidos** (reemplaza la `<table>`): cada pedido es una fila redondeada (`border-radius` ~12px, fondo `--bg-subtle`, separación 0.5rem), una sola línea en desktop:
   - `>` (chevron de lucide-react, rota 90° al abrir) · código `#xxxx` · cliente (nombre en negrita y debajo el correo en `--text-muted`, truncado con ellipsis) · fecha corta · total `S/` en negrita · método (Mercado Pago / nombre del método) · Badge de estado (Pendiente/Aprobado/Rechazado + `renderMpBadge`) · botón `⋯` (MoreHorizontal).
   - Toda la fila (excepto `⋯`) alterna el desplegado. Usar `<button aria-expanded>` para el toggle.
   - **Desplegado** (debajo de la fila, mismo fondo): grid de 2–3 columnas con Entrega (dirección, referencia, sede, envío S/, "llega en X–Y min"), Productos (lista de detalleVentas con cantidad, talla/color si existen, subtotal), Revisión (motivo de rechazo, revisado por, fecha de revisión) si aplica.
   - **Menú `⋯`**: dropdown simple con "Ver detalle" (abre el modal actual), "Aprobar" y "Rechazar" (solo si `aprobado === null`, abren los modales actuales). Cerrar al hacer clic fuera o con Escape.
4. **Móvil (< 768px)**: la fila se apila (código + estado arriba, cliente, total abajo); el desplegado en 1 columna.
5. Estados vacíos y carga: seguir usando `Loading`, `EmptyState`, `Alert` existentes.

## Verificación
- `cd web && npm run build` sin errores de TypeScript.
- Sin `any` nuevos, sin dependencias nuevas (lucide-react ya está instalado).
