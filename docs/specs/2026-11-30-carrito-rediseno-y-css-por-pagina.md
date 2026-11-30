# Carrito: menos scroll + CSS propio por página (solo frontend)

## Problema
`/carrito` (`web/src/pages/Carrito.tsx`) obliga a mucho scroll vertical: la columna derecha apila Resumen + Entrega + aviso demo + lista vertical de métodos de pago (cada método es una tarjeta alta) + botón. La izquierda queda casi vacía.
Además todos los estilos de todas las páginas viven en `web/src/index.css` (2878 líneas).

## Referencia visual
"Order Summary" estilo Koala UI: dos tarjetas lado a lado de alto parecido.
- Izquierda "Resumen del pedido" con contador "N productos": filas de producto compactas (miniatura 64px, nombre, talla/color · precio c/u, control − 1 + pequeño, subtotal y papelera a la derecha), y debajo las líneas Subtotal / Envío / Total.
- Derecha "Datos de pago": campos y elección de método como **tarjetas horizontales en grilla** (3 por fila: icono + nombre + radio arriba a la derecha, la elegida con borde `--accent`), separador fino con texto ("Entrega", "Método de pago").

## Qué hacer
1. **Layout** (desktop ≥ 1024px): grid `1fr 1fr` (o `1.1fr 1fr`), gap ~1.5rem, las dos tarjetas alineadas arriba.
   - Columna izquierda: los ítems + Resumen (subtotal, envío, aviso "te faltan S/ X para envío gratis" en una línea chica, Total) + "Vaciar carrito" como link discreto. El Resumen se MUEVE aquí desde la derecha.
   - Columna derecha: Entrega (dirección elegida / agregar dirección) + Método de pago + botón de pagar al final.
   - Mobile (< 1024px): una columna, primero el resumen y luego el pago.
2. **Métodos de pago**: grilla `repeat(auto-fill, minmax(150px, 1fr))` de tarjetas cortas (≈ 72px de alto): radio arriba-derecha, título en una línea, subdato (p. ej. "944 159 163", "Yape, saldo MP") en texto chico truncado. La papelera de un método guardado queda pequeña en la esquina. "+ Agregar nuevo método" como tarjeta punteada dentro de la misma grilla.
3. **Aviso demo** (tarjetas de prueba): colapsarlo a una sola línea con un `<details>` ("Modo demo: ver tarjetas de prueba") en vez del bloque grande.
4. **Pasos** (1 Bolsa · 2 Entrega · 3 Pago · 4 Confirmación): que no queden tapados por el header sticky (hoy se ven cortados arriba). Dales `margin-top` o `scroll-margin-top` suficiente.
5. Formularios inline (agregar dirección / método): mantener la lógica; que se muestren dentro de la tarjeta derecha sin romper la grilla.

## CSS propio
- Crear `web/src/pages/Carrito.css` e importarlo en `Carrito.tsx` (`import './Carrito.css'`).
- MOVER (cortar, no copiar) desde `web/src/index.css` todas las reglas del carrito/checkout: la sección que empieza en el comentario de la línea ~2282 (encabezado "Tu bolsa", pasos, lista, cantidad, resumen sticky, etc.) y todas las reglas con selectores `.cart-*` y `.payment-*` que solo usa el carrito. **Excepción**: `.cart-button-link` y `.cart-badge-count` (≈ línea 659) son del header: se quedan en index.css. Antes de mover una clase, verifica con búsqueda que no se usa en otro `.tsx` (si se usa en otro lado, se queda en index.css).
- No dejes reglas duplicadas en ambos archivos.

## Archivos permitidos
`web/src/pages/Carrito.tsx`, `web/src/pages/Carrito.css` (nuevo), `web/src/index.css` (solo quitar lo movido).

## NO tocar
Backend, `lib/*`, `components/MpCardBrick.tsx` (solo se puede envolver), lógica de pago/Mercado Pago, validaciones, llamadas a la API, estados. Es un cambio de presentación.

## Verificación
`cd web && npm run build` sin errores. Sin dependencias nuevas.
