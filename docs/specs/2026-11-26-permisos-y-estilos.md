# Spec: permisos configurables (roles + usuarios) y rediseño visual de tienda

Fecha: 2026-11-26. Backend lo hace Claude. Front: g-front (Gemini 3.8) = estilos globales; g-front-2 (Gemini 4 Argon) = pantalla de permisos. Archivos distintos por panel.

Reglas comunes del front (siguen vigentes): kit `src/components/ui` (Button, Input, Select, Textarea, Card, Modal, ConfirmModal, Alert, Badge, Tabs, PageHeader, SectionTitle, FormGrid, Loading, EmptyState). Cero `style={{}}` en páginas. TS estricto sin `any`. Texto en español. Sin librerías npm nuevas. Errores: `err instanceof ApiError ? err.message : 'Error inesperado'` en `<Alert>`. Todo botón de acción dentro de `<Can permiso>`.

## 1. Permisos (contrato backend, ya decidido)

Permisos (string). Cada módulo tiene un permiso "ver" que decide si el módulo aparece:

| Módulo | Código | Descripción |
|---|---|---|
| Tienda | PEDIDO_CREAR | Comprar (confirmar pedido) |
| Tienda | PEDIDO_VER | Ver el módulo "Mis pedidos" |
| Tienda | METODO_PAGO_GESTIONAR | Agregar y eliminar métodos de pago |
| Productos | PRODUCTO_VER | Ver el módulo Productos del panel |
| Productos | PRODUCTO_CREAR | Crear, editar y eliminar productos y variantes |
| Productos | STOCK_ACTUALIZAR | Cambiar el stock |
| Productos | VARIANTE_ELIMINAR | Eliminar variantes |
| Usuarios | USUARIO_LISTAR | Ver el módulo Usuarios |
| Usuarios | ADMIN_CREAR | Crear administradores |
| Permisos | PERMISOS_GESTIONAR | Ver el módulo Permisos y cambiar permisos |

Roles fijos: USER, MANAGER, ADMIN (no se crean roles nuevos). Permisos efectivos de un usuario = (unión de permisos de sus roles + `extra`) − `denegados`.

Endpoints (prefijo `/api/v1`; todos exigen PERMISOS_GESTIONAR salvo `GET /admin/users` que exige USUARIO_LISTAR):

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| GET | `/admin/permisos/catalogo` | – | `PermisoInfo[]` = `{codigo, modulo, descripcion}[]` (en el orden de la tabla) |
| GET | `/admin/roles` | – | `RolAdmin[]` = `{idRol, nombreRol, permisos: string[]}[]` |
| PUT | `/admin/roles/{idRol}/permisos` | `{permisos: string[]}` | `RolAdmin` |
| GET | `/admin/users` | – | `UsuarioAdmin[]` (igual que hoy; `roles` ahora trae también `permisos`) |
| GET | `/admin/users/{idUser}/permisos` | – | `PermisosUsuario` |
| PUT | `/admin/users/{idUser}/permisos` | `{extra: string[], denegados: string[]}` | `PermisosUsuario` |
| PUT | `/admin/users/{idUser}/roles` | `{roles: string[]}` (al menos 1) | `PermisosUsuario` |

`PermisosUsuario = {idUser, email, nombreCompleto, roles: string[], permisosRol: string[], extra: string[], denegados: string[], efectivos: string[]}`

Errores 400 con mensaje listo: quitar PERMISOS_GESTIONAR al rol ADMIN; dejarse a uno mismo sin PERMISOS_GESTIONAR; código de permiso o rol desconocido; usuario sin roles. 404 si no existe.

Los cambios valen al instante en el backend (se leen de la BD en cada request). El front del usuario afectado los ve al recargar `/cuenta/me`.

## 2. g-front-2 (Gemini 4 Argon) — pantalla Permisos

Archivos: `src/lib/types.ts`, `src/lib/auth.tsx`, `src/pages/admin/AdminPage.tsx`, `src/pages/admin/Permisos.tsx` (nuevo), `src/pages/admin/admin.css`, `src/pages/MisPedidos.tsx`. NO tocar `index.css`, `ui.css`, `components/ui/*`, `Header.tsx`.

- `types.ts`: agregar los 3 permisos nuevos (PEDIDO_VER, PRODUCTO_VER, PERMISOS_GESTIONAR) al tipo `Permiso`; tipos `PermisoInfo`, `RolAdmin`, `PermisosUsuario`; en `UsuarioAdmin.roles` agregar `permisos: string[]`.
- `auth.tsx`: exponer `recargarMe: () => Promise<void>` en el contexto (reusar `cargarMe`).
- `AdminPage.tsx`: pestañas visibles según permiso: Productos = PRODUCTO_VER, Usuarios = USUARIO_LISTAR, Permisos = PERMISOS_GESTIONAR (pestaña nueva). Si no tiene ninguno, `EmptyState` "Sin acceso".
- `MisPedidos.tsx`: cambiar el chequeo `PEDIDO_CREAR` por `PEDIDO_VER`.
- `Permisos.tsx`: `Tabs` "Por rol" / "Por usuario".
  - **Por rol**: `Select` del rol → matriz agrupada por `modulo` (una `Card` por módulo, título = módulo) con un checkbox por permiso (código en `Badge` pequeño + descripción). Botón "Guardar cambios" (deshabilitado si no hay cambios) → PUT → Alert ok. Mostrar cuántos usuarios… NO (no hay dato). Tras guardar llamar `recargarMe()` (por si el admin se cambió a sí mismo).
  - **Por usuario**: buscador `Input` (filtra por nombre/email en memoria sobre `GET /admin/users`) + lista de usuarios a la izquierda; al elegir uno, `GET /admin/users/{id}/permisos`. A la derecha:
    - Roles: checkboxes USER / MANAGER / ADMIN → botón "Guardar roles" → PUT roles.
    - Matriz por módulo: cada permiso con un control de 3 estados (botones segmentados): "Del rol" (heredado; muestra ✓ o — según `permisosRol`), "Permitir" (va en `extra`), "Denegar" (va en `denegados`). Columna final "Efectivo" con `Badge tone="ok"` Sí / `tone="neutral"` No calculado en vivo con la fórmula de arriba.
    - Botón "Guardar permisos" → PUT permisos → reemplazar el estado con la respuesta → `recargarMe()`.
  - Errores 400 en `Alert`. Layout de dos columnas en `admin.css` (`.perm-layout`, `.perm-user-list`, `.perm-matrix`, `.perm-seg` para el segmentado), responsivo (una columna < 900px). Usar las variables de `:root` (`--accent`, `--surface`, `--border`, `--radius-*`, `--shadow-*`), no colores sueltos.

## 3. g-front (Gemini 3.8) — rediseño visual global de tienda

Archivos: `index.html`, `src/index.css`, `src/components/ui/ui.css`, `src/components/Header.tsx`, `src/components/Footer.tsx` (nuevo), `src/App.tsx` (solo montar `<Footer/>`), `src/pages/Catalogo.tsx` (solo marcado/clases, NO la lógica de carga/filtros), `src/pages/Login.tsx`, `src/pages/Registro.tsx`. NO tocar `components/ui/index.tsx` (la API del kit no cambia), ni `admin/*`, `MisPedidos.tsx`, `lib/*`.

Skill a seguir: `C:/Users/CRISTHIAN/.claude/plugins/marketplaces/claude-plugins-official/plugins/frontend-design/skills/frontend-design/SKILL.md` (léela primero).

Dirección: boutique de moda editorial y cálida (referencias: COS, Zara, & Other Stories, Aritzia). Nada de look "admin genérico".
- **Fuentes**: Google Fonts en `index.html` (preconnect + link): "Cormorant Garamond" (títulos, 500/600) y "Jost" (texto/UI, 300/400/500). Actualizar `--font-serif` y `--font-sans`.
- **Paleta** en `:root` (todo el resto usa variables): fondo marfil `--bg: #f7f3ee`, superficie `--surface: #ffffff`, `--bg-subtle: #efe8df`, texto `--text: #1f1a17`, `--text-muted: #7a6f66`, borde `--border: #e4dbd0`, primario carbón `--primary: #1f1a17`, acento terracota `--accent: #b5653d` (+ `--accent-hover`, `--accent-soft`), `--danger`, `--ok`, `--warning`. Sombras suaves cálidas. Radios: `--radius-sm 6px`, `--radius-md 10px`, `--radius-lg 16px`.
- **Fondo**: body con el marfil + un degradado radial sutil (sin imágenes externas). 
- **Controles globales** (en `index.css`/`ui.css`, afectan a todo el kit): `.input`/select/textarea de 44px de alto, fondo `--surface`, borde 1px `--border`, radio `--radius-md`, foco con anillo `0 0 0 3px var(--accent-soft)` y borde `--accent`; select con flecha propia (SVG en `background-image` data-URI) y `appearance: none`; checkbox/radio con `accent-color: var(--accent)`. Botones: primario carbón con hover a acento, ghost con borde, danger; transición 150ms; `btn-sm`. Card: superficie blanca, borde, radio lg, sombra suave. Tabs tipo "pill". Badge en mayúsculas pequeñas. Modal con fondo desenfocado. Tablas (`table`) globales legibles: cabecera en mayúsculas pequeñas, filas con hover.
- **Header**: barra superior delgada de anuncio ("Envío gratis desde S/ 199 · Cambios en 30 días"), luego header sticky con fondo translúcido + blur, logo "VICKY" en serif con tracking amplio al centro o izquierda, navegación en mayúsculas pequeñas con subrayado animado, ícono de bolsa (SVG inline) con contador del carrito (`useCart`, ya existe en `lib/cart.tsx`; leer su API). Enlaces por permiso: "Mis pedidos" con `PEDIDO_VER`; "Admin" visible si `puede('PRODUCTO_VER') || puede('USUARIO_LISTAR') || puede('PERMISOS_GESTIONAR')` (estos 3 permisos los agrega g-front-2 al tipo `Permiso` en `types.ts`; si aún no compila por eso, es esperado: no edites `types.ts`). Menú hamburguesa simple en móvil.
- **Catálogo**: hero a ancho completo arriba (degradado cálido + texto "Nueva colección" / subtítulo / botón "Ver colección" que hace scroll a la grilla), luego barra de filtros como "chips"/barra limpia, grilla responsiva 2/3/4 columnas. Tarjeta de producto estilo tienda: imagen 3:4 con `object-fit: cover`, zoom suave al hover, badge "Agotado"/"Nuevo" sobre la imagen, nombre, precio destacado, selector de variante y botón. Sin cambiar la lógica (estado, efectos, llamadas).
- **Footer**: 3–4 columnas (marca + texto corto, Ayuda, Tienda, Síguenos) y línea de copyright.
- **Login/Registro**: tarjeta centrada sobre fondo con panel decorativo (degradado) a un lado en escritorio.
- Responsivo de 360px a 1440px. Accesible: contraste AA, `:focus-visible` visible, `aria-label` en íconos.

## Verificación
`cd web && npx tsc -b && npx vite build` sin errores (cada panel: si falla solo por el archivo del otro panel, avisar y no tocarlo); `grep -rn "style={{" src` vacío. Claude revisa los archivos y prueba en el navegador.

## 4. Editar variante completa (g-front-2, archivo `src/pages/admin/Productos.tsx`)

Backend cambia `PUT /products/variante/{codigo}`: ahora es **multipart/form-data** (`FormData`, sin header Content-Type manual), permiso PRODUCTO_CREAR. Campos: `talla`, `color`, `precio`, `stock` (obligatorios), `foto1`, `foto2`, `foto3` (File opcional: si viene, reemplaza), `quitarFoto1`, `quitarFoto2`, `quitarFoto3` (`"true"` para borrar esa foto). Respuesta: `Variante` con el **código posiblemente nuevo** (si cambió talla/color el código se regenera): reemplazar la fila usando el código viejo como clave.
Errores: 400 precio ≤ 0 / stock < 0 / talla o color vacíos; 409 "la variante tiene ventas: no se puede cambiar talla ni color" y 409 si ya existe otra variante con esa talla y color.

Modal "Editar variante": `FormGrid cols={2}` con `Input` talla, `Input` color, `Input type=number` precio (step 0.01), `Input type=number` stock; debajo 3 casillas de foto (miniatura actual o "Sin foto", `input type=file accept="image/*"` para reemplazar con vista previa vía `URL.createObjectURL` —revocarla al cerrar—, y botón ghost "Quitar" que marca `quitarFotoN`). Aviso (`hint`) bajo talla/color: "Cambiar talla o color cambia el código de la variante". Guardar con `loading`. El atajo de stock para quien solo tiene STOCK_ACTUALIZAR se mantiene igual.
