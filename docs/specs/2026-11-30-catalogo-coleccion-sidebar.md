# Catálogo → sección "Colección" con barra lateral de filtros (solo frontend)

## Referencia
Tienda "Shop With Category" (Mooncart): filtros en una columna a la izquierda y productos a la derecha, con barra de herramientas arriba de la grilla. Paleta Vicky (variables de `index.css`, acento naranja `--accent`). Nada de verde.

## Hoy
En `web/src/pages/Catalogo.tsx` la sección `#coleccion-productos` tiene una tarjeta blanca con pastillas de categoría + pastillas de género + buscador, y debajo la grilla. Ocupa mucho y no se entiende qué filtros están activos.

## Qué hacer (dentro de la sección Colección; NO tocar hero, beneficios ni "Compra por categoría")
1. **Layout** desktop (≥ 1024px): grid `240px 1fr`, gap 2rem. Móvil: la barra lateral se oculta tras un botón "Filtros" (con `SlidersHorizontal` de lucide) que la despliega arriba de la grilla.
2. **Barra lateral** (`aside`, fondo `--surface`, borde, radio, `position: sticky; top: 6rem`):
   - Encabezado "Filtros" con icono.
   - Buscador (el mismo estado `busqueda`), con icono de lupa a la derecha.
   - **Categoría**: lista vertical de botones de texto (no pastillas): "Todas" + cada categoría. La activa en negrita con barra/indicador `--accent` a la izquierda.
   - **Género**: lista igual: Todos, Mujer, Unisex, Varón (usar `etiquetaGenero(g)` que ya está importado).
   - **Ordenar por** (estado nuevo, solo cliente): Recomendado (orden actual), Precio: menor a mayor, Precio: mayor a menor, Nombre A–Z. Ordena el array de productos ya cargado; el precio es el menor precio de sus variantes (usa el mismo dato que hoy muestra la tarjeta).
   - Botón "Limpiar filtros" al final (usa `handleLimpiarFiltros`, y resetea el orden), solo visible si hay algún filtro.
3. **Barra de herramientas** sobre la grilla (una línea): chips de filtros activos (categoría, género, búsqueda) cada uno con `X` que lo quita · texto "Mostrando N productos" a la izquierda · select "Ordenar" a la derecha en desktop (el mismo estado del punto 2; usa el `Select` global si encaja, si no un `<select>` simple con clase `cat-*`).
4. Grilla: mantener la tarjeta actual; en desktop 3–4 columnas dentro del espacio derecho (`repeat(auto-fill, minmax(220px, 1fr))`).
5. Quitar la tarjeta blanca de pastillas actual (ya no se usa) y su CSS.

## Reglas
- Archivos permitidos: `web/src/pages/Catalogo.tsx`, `web/src/pages/Catalogo.css`. Clases con prefijo `cat-`.
- No cambiar llamadas a la API, ni la carga de variantes, ni la lógica de agregar al carrito.
- Reutilizar componentes de `web/src/components/ui/index.tsx`.
- Sin dependencias nuevas, sin `any`. Mantener finales de línea LF.
- Accesible: listas de filtros con `aria-pressed`, botón móvil con `aria-expanded`.

## Verificación
`cd web && npm run build` sin errores.
