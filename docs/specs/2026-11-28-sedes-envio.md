# Spec: sedes, direcciones de entrega y cálculo de envío

## Reglas de negocio (backend, ya hecho)
- La entrega es por motorizado propio desde la **sede activa más cercana** a la dirección del cliente.
- Distancia = línea recta × 1.3 (aproxima calles). Cobertura máxima: **15 km**. Más lejos: 400 "Tu dirección está a X km…".
- Costo de envío = S/ 5 + S/ 1 por km, redondeado a 2 decimales. **Gratis si el subtotal de productos ≥ S/ 199**.
- Tiempo = 20 min de preparación + km a 20 km/h, redondeado hacia arriba a múltiplo de 5 → rango `minutosMin`–`minutosMax` (max = min + 20).
- Sin sedes activas: 409. El pedido guarda una **copia** de la dirección (dirección, referencia, lat/lng), la sede asignada, la distancia, el envío y el tiempo. `ventaTotal` = productos + envío.
- Las sedes no se borran: `DELETE` las desactiva (los pedidos las referencian).
- Lógica en `api/.../service/Envio.java` (test `EnvioTest`).

## Contrato API (prefijo `/api/v1`; en el front `api()` ya lo agrega)
| Método | Ruta | Permiso | Body / respuesta |
|---|---|---|---|
| GET | `/sedes` | `SEDE_GESTIONAR` | `Sede[]` (activas e inactivas) |
| POST | `/sedes` | `SEDE_GESTIONAR` | `{nombre, direccion, latitud, longitud, activa}` → `Sede` |
| PUT | `/sedes/{id}` | `SEDE_GESTIONAR` | igual → `Sede` |
| DELETE | `/sedes/{id}` | `SEDE_GESTIONAR` | 204, la desactiva |
| GET | `/direcciones` | `PEDIDO_CREAR` | `Direccion[]` del usuario |
| POST | `/direcciones` | `PEDIDO_CREAR` | `{etiqueta, direccion, distrito, referencia, latitud, longitud}` → `Direccion`. Sin lat/lng: 400 "Marca la ubicación en el mapa" |
| DELETE | `/direcciones/{id}` | `PEDIDO_CREAR` | 204 |
| GET | `/direcciones/{id}/envio?subtotal=123.4` | `PEDIDO_CREAR` | `CotizacionEnvio` o 400/409 con mensaje listo para mostrar |
| POST | `/orders/crear-pedido` | `PEDIDO_CREAR` | ahora **exige** `direccionId` además de `metodoSeleccionado` e `items` |

Tipos ya agregados en `web/src/lib/types.ts`: `Sede`, `Direccion`, `CotizacionEnvio`, permiso `SEDE_GESTIONAR` y los campos de entrega de `Venta`.

## Componente global ya hecho
`web/src/components/ui/MapaPin.tsx` (Leaflet + OpenStreetMap, ya instalado):
```tsx
import { MapaPin } from '../components/ui/MapaPin'   // ajusta la ruta relativa
<MapaPin lat={lat} lng={lng} onChange={(la, lo) => { setLat(la); setLng(lo) }} alto={260} />
```
Trae buscador de direcciones, botón "Mi ubicación" y pin arrastrable. **No crear otro mapa.**

## Front — panel A (g-front-2): Sedes en el admin
Archivos: NUEVO `web/src/pages/admin/Sedes.tsx`, `web/src/pages/admin/AdminPage.tsx`, `web/src/pages/admin/admin.css`.
- Pestaña "Sedes" visible con `SEDE_GESTIONAR`, igual que las otras pestañas (`puede(...)`, `<Can>`).
- Tabla (`.table`, `.table-responsive`): nombre, dirección, coordenadas (4 decimales), estado (`Badge` ok "Activa" / neutral "Inactiva"), acciones Editar / Desactivar.
- Botón "Nueva sede" → `Modal` con `Input` nombre, `Input` dirección, `MapaPin` y un check "Activa". "Guardar" deshabilitado hasta tener nombre, dirección y punto en el mapa. Editar reutiliza el mismo modal.
- Desactivar con `ConfirmModal` ("Los pedidos nuevos ya no saldrán de esta sede").
- `Loading`, `Alert` de error/ok, `EmptyState` ("Aún no hay sedes: sin sedes activas no se pueden hacer pedidos").

## Front — panel B (g-front): dirección en el carrito y entrega en los pedidos
Archivos: `web/src/pages/Carrito.tsx`, `web/src/pages/MisPedidos.tsx`, `web/src/pages/admin/Pedidos.tsx`, sección `/* CARRITO */` de `web/src/index.css`.
- Carrito: los pasos pasan a **1 Bolsa · 2 Entrega · 3 Pago · 4 Confirmación**.
- Bloque "Entrega" en el resumen, antes del pago: las direcciones del usuario como tarjetas tipo radio (`role=radiogroup`, `aria-checked`), con etiqueta, dirección, distrito y botón de icono para eliminar. Por defecto, la primera.
- "+ Agregar dirección" despliega un formulario en línea: `Input` etiqueta (placeholder "Casa, Trabajo…"), `Input` dirección, `Input` distrito, `Input` referencia y `MapaPin`. Al guardar, queda seleccionada.
- Al elegir dirección o cambiar el subtotal: `GET /direcciones/{id}/envio?subtotal=` y mostrar "Sale de *Sede X* · 3.4 km · Llega en 40–60 min". El resumen pasa a Subtotal / Envío ("Gratis" si es 0) / Total. Si el endpoint da error, mostrar su mensaje en `Alert` y deshabilitar Confirmar.
- La nota "Envío gratis desde S/ 199": si el subtotal es menor, "Te faltan S/ X para envío gratis".
- Motivos de Confirmar deshabilitado: agregar "Agrega o elige una dirección de entrega" y "Tu dirección está fuera de cobertura".
- `crear-pedido` envía `direccionId`.
- MisPedidos y admin/Pedidos (tabla + modal de detalle): mostrar dirección de entrega, referencia, sede, envío y "Llega en X–Y min". Si los campos son null (pedidos viejos), no mostrar nada.

## Reglas
- Todo centralizado: kit `components/ui` + `MapaPin`. Nada de `alert()`/`confirm()`.
- No instalar paquetes, no tocar `api/`, ni `MapaPin.tsx`, ni `ui.css`, ni `types.ts` (si falta un tipo, avisa).
- Cada panel toca **solo sus archivos**.

## Verificación
`cd web; npx tsc -b; npm run build` sin errores.
