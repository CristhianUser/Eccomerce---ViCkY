# Mis Pedidos: editar/cancelar + detalle de pedido global + pago con estilo Vicky

## Reglas de negocio (backend lo hace Claude)
- El cliente solo puede **editar cantidades** o **cancelar** un pedido suyo que esté **pendiente y sin pago en curso**:
  `aprobado === null && (!mpPaymentId || mpEstado === 'rejected')`.
  Pedido aprobado, rechazado, cancelado o con pago en Mercado Pago (approved/pending/in_process/monto_distinto): **sin botones** de editar/eliminar.
- Cancelar = devuelve stock y deja el pedido como `aprobado: false`, `cancelado: true`, `motivoRechazo: "Cancelado por el cliente"` (no se borra).
- Editar = cambiar cantidades de los productos que ya tiene (0 = quitar). No se agregan productos nuevos. Debe quedar al menos uno (para quitar todo, se cancela). Se recalculan stock, envío y total; si el pedido es de Mercado Pago se regenera `mpInitPoint`.

## Contrato API (base `/api/v1`, usar `api<T>()` de `lib/api.ts`)
- `PATCH /orders/{idVenta}/cancelar` (sin body) → `Venta`
- `PUT /orders/{idVenta}/items` body `{ "items": [{ "codigoVariante": "ZAP-U-58368-BLA-40", "cantidadVariante": 2 }] }` → `Venta`
- Errores: 409/400 con mensaje (mostrar con `Alert`).
- `Venta` gana el campo `cancelado: boolean | null` (agregarlo en `web/src/lib/types.ts`).

## Colores de acción (todas las pantallas de pedidos)
Usar las variantes del `Button` global: **Aprobar = `success` (verde)**, **Eliminar/Cancelar/Rechazar = `danger` (rojo)**, **Editar = `edit` (ámbar)**. Estado "Cancelado" = `Badge tone="neutral"`; Rechazado `danger`; Aprobado `ok`; Pendiente `warning`.

## Componente global nuevo: `web/src/components/PedidoDetalleModal.tsx` (+ `PedidoDetalleModal.css`, clases `pdm-`)
Contrato (lo crea g-front-2, lo usan admin y Mis Pedidos):
```tsx
export function PedidoDetalleModal(props: {
  open: boolean
  pedido: Venta | null
  cliente?: { nombre: string | null; email: string | null }   // solo admin lo pasa
  onClose: () => void
  acciones?: ReactNode   // botones extra en el footer (antes de "Cerrar")
}): JSX.Element
```
Diseño (reemplaza el modal actual, que hoy pega etiqueta y valor sin espacio y se ve desordenado):
- Usa el `Modal` global (size `lg`). Título `Pedido #codigo`, subtítulo "Realizado el dd/mm/aaaa hh:mm" + Badge de estado.
- Fila de 3–4 bloques tipo tarjeta (`--bg-subtle`, radio 12px, padding): **Cliente** (si viene), **Entrega** (dirección; Ref.; Sede; "Envío: Gratis/S/ x · Llega en X–Y min" cada uno en su línea), **Pago** (Mercado Pago / nombre del método + badge MP si aplica). Etiqueta chica en mayúsculas `--text-muted` arriba y valor debajo.
- Lista de productos: filas con nombre (negrita) + "Talla · Color · Cód" en muted, "x cantidad", subtotal a la derecha. No tabla de 5 columnas.
- Resumen a la derecha abajo: Subtotal, Envío, **Total** grande (`--font-display`).
- Si `motivoRechazo`: bloque `Alert` (danger si rechazado, neutral/info si cancelado) con motivo, revisado por y fecha.
- Responsive: bloques en 1 columna < 768px.

## Panel g-front (gemini-3.8-flash-high) — archivos: `web/src/pages/MisPedidos.tsx`, `web/src/pages/MisPedidos.css` (nuevo, clases `misped-`), `web/src/lib/types.ts` (solo agregar `cancelado`)
Rediseñar Mis Pedidos con el mismo estilo que `web/src/pages/admin/Pedidos.tsx` (mírala como referencia, no la edites):
1. Fila de `StatCard` (global): "Total comprado" (highlight, suma de `ventaTotal` aprobados), "Pendientes", "Aprobados", "Rechazados/Cancelados"; clic filtra.
2. Lista de filas redondeadas (`--bg-subtle`) de una línea: chevron que despliega · `#codigo` · fecha · nº de productos · total · Badge estado · acciones.
3. Acciones por fila (solo si editable según la regla de arriba): **Editar** (`Button variant="edit" size="sm"`), **Eliminar** (`variant="danger" size="sm"`). Siempre: "Ver detalle" (abre `PedidoDetalleModal`). Mantener el botón actual "Pagar con Mercado Pago" (reintento) donde ya aparece.
4. Editar abre un `Modal` con cada producto: nombre, talla/color, precio unitario y control − cantidad + (mínimo 0; 0 = se quitará, mostrar tachado), total estimado de productos; Guardar → `PUT /orders/{id}/items`, reemplaza el pedido en la lista con la respuesta. Si todo queda en 0, deshabilitar Guardar y sugerir Eliminar.
5. Eliminar → `ConfirmModal danger` "¿Cancelar el pedido #x? Se devolverán los productos al stock." → `PATCH /orders/{id}/cancelar`.
6. Desplegado de la fila: productos + entrega (como en admin), y motivo si fue rechazado/cancelado.
7. Si `cancelado` → Badge "Cancelado" (neutral), no "Rechazado".
8. Alertas de éxito con `AlertGlass`/`Alert` que ya use la página (no crear sistemas nuevos).

## Panel g-front-2 (gemini-4-argon-high) — archivos: `web/src/components/PedidoDetalleModal.tsx` + `.css` (nuevos), `web/src/pages/admin/Pedidos.tsx`, `web/src/pages/admin/admin.css`, `web/src/pages/Carrito.tsx`, `web/src/pages/Carrito.css`, `web/src/components/MpCardBrick.tsx`
1. Crear `PedidoDetalleModal` (contrato de arriba) y usarlo en admin Pedidos en lugar del modal "Ver Detalle" actual (líneas ~522–692), pasándole `cliente` y como `acciones` los botones Aprobar (`success`) / Rechazar (`danger`) si `aprobado === null`. Borrar el CSS que quede sin uso.
2. Admin Pedidos: en el menú `⋯` y en cualquier botón, Aprobar verde / Rechazar rojo (texto o icono de color). Badge "Cancelado" (neutral) si `pedido.cancelado`.
3. Carrito: el aviso de tarjetas de prueba hoy está escondido en `<details>` (`cart-demo-details`, ~línea 836) y el usuario cree que se borró. Mostrarlo visible siempre (bloque chico tipo `Alert` info/warning, 2–3 líneas, con los datos de prueba en `<code>`), justo encima del formulario de tarjeta.
4. `MpCardBrick.tsx`: pasar `customization` al `create('cardPayment', …)` para que use el estilo Vicky en vez del azul de Mercado Pago:
   ```ts
   customization: { visual: { hideFormTitle: true, style: { theme: 'flat', customVariables: {
     baseColor: '#e8590c', baseColorFirstVariant: '#c2410c', baseColorSecondVariant: '#f4a26b',
     textPrimaryColor: '#0c0c0c', textSecondaryColor: '#5f5b56',
     inputBackgroundColor: '#ffffff', formBackgroundColor: '#ffffff', outlinePrimaryColor: '#e0ddd8',
     buttonTextColor: '#ffffff', errorColor: '#c0392b', successColor: '#2e7d47',
     fontSizeSmall: '13px', fontSizeMedium: '15px', fontWeightSemiBold: '600',
     borderRadiusSmall: '6px', borderRadiusMedium: '10px', borderRadiusLarge: '12px',
     formPadding: '0px', inputVerticalPadding: '12px', inputHorizontalPadding: '14px',
   } } } }
   ```
   (Si TypeScript no deja algún nombre, quitar solo ese.) Como el título del Brick se oculta, mostrar arriba nuestro propio título "Tarjeta de crédito o débito" con la clase de títulos del carrito.

## Reglas comunes
- Reutilizar componentes de `web/src/components/ui/index.tsx` (Button, Badge, Modal, ConfirmModal, StatCard, Alert, EmptyState, Loading). No crear alertas/modales propios.
- Paleta de `index.css` (`--accent` naranja, `--ok`, `--danger`, `--warning`, `--bg-subtle`…). Nada de azul.
- Sin `any`, sin dependencias nuevas, finales de línea LF. No tocar backend ni archivos de otro panel.
- Verificación: `cd web && npm run build` sin errores (puede fallar mientras el otro panel no termine; reportarlo).
