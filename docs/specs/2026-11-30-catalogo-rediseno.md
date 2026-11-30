# Catálogo: rediseño estilo "tienda moderna" + CSS propio (solo frontend)

## Referencia elegida
Estilo "Nova Finds": limpio, mucho blanco, secciones con título a la izquierda y "Ver todo →" a la derecha. Se descartan el layout tipo POS (panel de transacción) y el marketplace recargado (banners azules, cuentas regresivas).
Mantener identidad Vicky: variables de `web/src/index.css` (`--bg`, `--surface`, `--bg-subtle`, `--text`, `--text-muted`, `--border`, `--accent` naranja `#e8590c`, `--font-display`, `--font-sans`). Nada de azul ni verde lima.

## Página
`web/src/pages/Catalogo.tsx` (hero `street-hero`, franja de categorías, beneficios, filtros, grid de productos y tarjeta de producto). Hoy sus estilos están en `web/src/index.css` (secciones "Hero tipo tienda streetwear", "Franja de categorías", "Beneficios", "Encabezado de la sección y filtros", "Grid de productos", "Tarjeta de producto", ~líneas 758–1380).

## Qué hacer
1. **Hero** más compacto (máx. ~60vh): título grande a la izquierda, subtítulo, 2 botones (primario "Ver colección" que hace scroll al grid, secundario outline), imagen/producto destacado a la derecha. Sin marca gigante calada si ocupa mucho alto.
2. **Franja de beneficios** justo debajo del hero: 4 ítems en fila con icono lucide naranja + título + subtítulo chico (Envío gratis desde S/ 199, Cambios en 30 días, Pago seguro con Mercado Pago, Atención L–S 9:00–19:00), separados por líneas verticales finas. 2×2 en móvil.
3. **"Compra por categoría"**: grilla de tarjetas (4 por fila desktop, 2 móvil) con fondo `--bg-subtle`, foto del primer producto de esa categoría si existe y nombre + "→". Al hacer clic aplica el filtro de categoría existente y hace scroll al grid. Usar los datos que ya carga (`/products/categorias`, productos ya cargados); no agregar llamadas nuevas a la API.
4. **Grid de productos** ("Colección" / "Tendencias"): 4–5 columnas desktop, 2 móvil. Tarjeta: imagen cuadrada en fondo `--bg-subtle` con badge opcional arriba-izq ("Nuevo"/"Agotado" si ya hay dato), nombre, precio en negrita, y un botón pequeño de bolsa naranja abajo-derecha que lleva al detalle o agrega según lo que ya haga hoy la tarjeta (no inventar lógica nueva de carrito).
5. Filtros: barra horizontal compacta encima del grid (pills de género/categoría + buscador a la derecha), reutilizando los estados y handlers que ya existen.

## CSS propio
- Crear `web/src/pages/Catalogo.css` e importarlo en `Catalogo.tsx`. Usar clases nuevas con prefijo `cat-`.
- **NO edites `web/src/index.css`** (otro agente lo está editando ahora). En tu resumen final, lista los selectores de index.css que quedaron sin uso tras tu cambio, para que Claude los borre después.
- Reutilizar componentes de `web/src/components/ui/index.tsx` (Button, Badge, EmptyState, Loading…) en vez de crear nuevos.

## Archivos permitidos
`web/src/pages/Catalogo.tsx`, `web/src/pages/Catalogo.css` (nuevo).

## NO tocar
`index.css`, `Carrito.*`, `pages/admin/*`, `lib/*`, backend. No cambiar llamadas a la API ni la lógica de filtros/variantes.

## Verificación
`cd web && npm run build` sin errores. Sin dependencias nuevas.
