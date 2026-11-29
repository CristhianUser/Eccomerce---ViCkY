# Spec: pago con Mercado Pago (Checkout Pro)

## Reglas (backend, ya hecho)
- El cliente paga en la página de Mercado Pago (tarjeta, Yape, etc.). El token de MP vive solo en el backend.
- `POST /orders/pagar-mp` crea el pedido **pendiente** (descuenta stock igual que `crear-pedido`) y devuelve el `Venta` con `mpInitPoint` = link de pago. El front redirige con `window.location.href = venta.mpInitPoint`.
- MP devuelve al cliente a `{front}/pago/resultado?payment_id=…&status=…&external_reference=<idVenta>&…` (también `collection_id`, `preference_id`). Si el cliente cancela, puede volver sin `payment_id`.
- El front **no decide** si se pagó: llama `POST /orders/{idVenta}/mp-confirmar?paymentId=<payment_id>` y el backend consulta el pago a MP. Se aprueba solo con status `approved`, del pedido correcto y monto exacto.
- `rejected` / `pending` / `in_process`: el pedido sigue pendiente (`aprobado: null`) y el cliente puede reintentar con `mpInitPoint`.
- `pago.metodo` es `null` en pedidos de Mercado Pago.

## Contrato API (prefijo `/api/v1`; `api()` ya lo agrega)
| Método | Ruta | Body / respuesta |
|---|---|---|
| POST | `/orders/pagar-mp` | `{direccionId, items:[{codigoVariante, cantidadVariante}]}` (igual que crear-pedido **sin** `metodoSeleccionado`) → `Venta` con `mpInitPoint`. Errores 400/409/502/503 con mensaje listo para mostrar |
| POST | `/orders/{idVenta}/mp-confirmar?paymentId=123` | sin body → `Venta` actualizado (`aprobado`, `mpEstado`). `paymentId` opcional |

Tipos ya en `web/src/lib/types.ts`: `Venta.mpPreferenceId`, `mpInitPoint`, `mpPaymentId`, `mpEstado`, y `pago.metodo: MetodoPago | null`.

## Front (g-front)
Archivos: `web/src/pages/Carrito.tsx`, NUEVO `web/src/pages/PagoResultado.tsx`, `web/src/App.tsx`, `web/src/pages/MisPedidos.tsx`, `web/src/pages/admin/Pedidos.tsx`, sección `/* CARRITO */` de `web/src/index.css`.

1. **Carrito, paso Pago**: arriba de los métodos guardados, una tarjeta-radio más: "Mercado Pago — Tarjeta, Yape y más. Pagas en la página segura de Mercado Pago". Se elige con el mismo radiogroup (p. ej. estado `pagoMp: boolean`; al elegirla `metodoSeleccionado` deja de importar). Que quede seleccionada por defecto si el usuario no tiene métodos guardados.
   - Con Mercado Pago elegido, el botón dice "Pagar con Mercado Pago" y llama `POST /orders/pagar-mp` con `{direccionId, items}`; en éxito vaciar el carrito igual que hoy al crear pedido y hacer `window.location.href = venta.mpInitPoint`. Mientras carga, botón deshabilitado con texto "Abriendo Mercado Pago…". Error → `Alert` con el mensaje.
   - Los motivos de botón deshabilitado ("Agrega un método de pago…") no aplican con Mercado Pago; dirección y cobertura sí.
2. **`PagoResultado.tsx`** (ruta `/pago/resultado` en `App.tsx`): lee `external_reference` y `payment_id` (o `collection_id`) de la URL con `useSearchParams`. Sin `external_reference` → `EmptyState` y link a "Mis pedidos". Con él: `Loading` y llamar `mp-confirmar`; luego mostrar:
   - `aprobado === true`: "¡Pago aprobado!" + número de pedido, total y "Llega en X–Y min" si hay minutos.
   - `mpEstado` `pending`/`in_process`: "Tu pago está en proceso" (Mercado Pago avisará; puedes revisar Mis pedidos).
   - `rejected` o sin pago: "El pago no se completó" + botón "Intentar de nuevo" (`window.location.href = venta.mpInitPoint`) si existe.
   - `monto_distinto`: "Recibimos un pago que no coincide con el pedido; lo revisaremos".
   - Siempre un botón/link a `/mis-pedidos`. Error de API → `Alert`.
   No usar `showSplash` ni alertas nuevas.
3. **MisPedidos**: donde se muestra el método de pago, si `pago.metodo` es null mostrar "Mercado Pago". Si el pedido está pendiente (`aprobado === null`), tiene `mpInitPoint` y `mpEstado !== 'approved'`, botón "Pagar ahora" que abre `mpInitPoint`.
4. **admin/Pedidos** (tabla + modal): `pago.metodo` null → "Mercado Pago"; si hay `mpEstado` mostrar un `Badge` (approved → ok "Pagado MP", pending/in_process → neutral "Pago en proceso", rejected → error/warn "Pago rechazado", monto_distinto → warn "Monto no coincide") y `mpPaymentId` en el modal.

## Reglas
- Todo centralizado: kit `components/ui` (`Button`, `Alert`, `Badge`, `Loading`, `EmptyState`, `Modal`). Nada de `alert()`/`confirm()`.
- No instalar paquetes; no tocar `api/`, `types.ts`, `ui.css` ni `MapaPin.tsx` (si falta un tipo, avisa).
- Cambios mínimos en `Carrito.tsx`: no reescribir lo que ya funciona.

## Verificación
`cd web; npx tsc -b; npm run build` sin errores.
