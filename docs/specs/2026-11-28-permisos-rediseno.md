# Spec: rediseño de Admin → Permisos (por rol / por usuario)

## Problema
La vista actual (lista de permisos en tarjetas grandes + detalle con buscador gigante) se ve desordenada, usa mucho espacio vacío y obliga a mucho scroll.

## Nuevo diseño
`web/src/pages/admin/Permisos.tsx` se reescribe con `Tabs` (horizontal, del kit) arriba: **"Por rol"** | **"Por usuario"**.

### Vista "Por rol" (matriz)
- Una `Card` con una tabla (`className="table"` dentro de `div.table-responsive`):
  - Columnas: `Permiso` (código en `<code>`/badge pequeño + descripción en texto muted debajo), luego **una columna por rol** (`nombreRol`, centrada).
  - Filas agrupadas por `modulo`: una fila de cabecera de grupo (`<tr className="perm-group-row"><th colSpan=...>TIENDA</th></tr>`), luego sus permisos.
  - Cada celda de rol: un checkbox nativo (`<input type="checkbox">`, accesible con `aria-label="<ROL> – <CODIGO>"`) marcado si `rol.permisos.includes(codigo)`.
  - Al cambiar: `PUT /admin/roles/{idRol}/permisos` con `{ permisos: [...set actualizado] }` → devuelve `RolAdmin`; reemplazar ese rol en el estado. Mientras guarda, deshabilitar los checkboxes de esa columna. Error → `Alert` arriba con el mensaje (`ApiError`). Después de guardar, `recargarMe()` (como hoy).
- Filas compactas (padding .6rem .9rem), cabecera de tabla `position: sticky; top: 0`.
- Arriba de la tabla, un texto muted corto: "Marca qué roles tienen cada permiso. Los cambios se guardan al instante."

### Vista "Por usuario" (dos columnas)
- Grid `perm-user-layout`: izquierda 320px, derecha `minmax(0,1fr)`; en ≤1000px una columna.
- **Izquierda** (`Card`): `Input` de búsqueda (type="search", placeholder "Buscar usuario", altura normal del kit, NADA de cajas altas) + lista de usuarios de `GET /admin/users` (`UsuarioAdmin[]`) filtrada por nombre/email. Cada ítem: botón de fila completa con nombre (bold) y email (muted, pequeño), activo con fondo `var(--accent-soft)` y borde `var(--accent)`. Lista con `max-height: 65vh; overflow:auto`.
- **Derecha**: sin usuario elegido → `EmptyState title="Elige un usuario"`. Con usuario: `GET /admin/users/{idUser}/permisos` → `PermisosUsuario`.
  - `Card` "Roles": chips-checkbox, uno por rol de `GET /admin/roles`; al cambiar `PUT /admin/users/{idUser}/roles` con `{ roles: [nombres] }` → devuelve `PermisosUsuario` (reemplazar estado). No permitir desmarcar el último (el backend también lo valida).
  - `Card` "Permisos": tabla compacta agrupada por módulo (igual que la matriz) con columnas: Permiso | Por rol (`Badge ok "Sí"` / `Badge neutral "No"` según `permisosRol`) | Ajuste | Resultado (`Badge ok "Tiene acceso"` / `Badge danger "Sin acceso"` según `efectivos`).
  - "Ajuste" = control segmentado de 3 botones `Button size="sm"`: "Según rol" (activo → `primary`), "Permitir" (activo → `success`), "Denegar" (activo → `danger`); inactivos → `ghost`. Estado actual: `denegados` incluye → denegar; `extra` incluye → permitir; si no → rol.
  - Al cambiar: `PUT /admin/users/{idUser}/permisos/{codigo}` con `{ estado: 'rol'|'permitir'|'denegar' }` (devuelve `UsuarioAsignado`, no `PermisosUsuario`): después volver a pedir `GET /admin/users/{idUser}/permisos` para refrescar. Deshabilitar esa fila mientras guarda. Luego `recargarMe()`.

### Común
- Cargar al montar: `/admin/permisos/catalogo` (`PermisoInfo[]`) y `/admin/roles` (`RolAdmin[]`). Usuarios solo cuando se abre "Por usuario".
- `Loading` mientras carga; errores con `Alert` del kit. Nada de `alert()`/`confirm()`.
- Ya NO se usa `/admin/permisos/{codigo}/asignaciones` ni el modal de roles actual.

## Archivos
- `web/src/pages/admin/Permisos.tsx` — reescribir completo.
- `web/src/pages/admin/admin.css` — **borrar** todo desde la línea `/* ===== Permisos en dos columnas` hasta el final del archivo (clases `perm-*` viejas y sus media queries) y agregar ahí las clases nuevas con prefijo `perm-` (p. ej. `perm-group-row`, `perm-matrix`, `perm-user-layout`, `perm-user-list`, `perm-user-item`, `perm-seg`) con sus media queries. En la regla de scroll fino cambiar `.perm-users-list` por `.perm-user-list`. NO tocar nada antes de esa línea.

## Reglas
- Kit global `web/src/components/ui` (`Tabs`, `Card`, `Input`, `Button`, `Badge`, `Alert`, `Loading`, `EmptyState`). Nada de `style={{}}`.
- Colores: permitir/aprobar = verde (`success`), denegar/eliminar = rojo (`danger`), editar = naranja (`edit`).
- Usar variables CSS existentes (`--accent`, `--accent-soft`, `--border`, `--bg-subtle`, `--text-muted`, `--radius-sm|md`).
- No tocar `api/`, `types.ts`, `index.css`, `ui/index.tsx`, ni otros archivos. No instalar paquetes. No usar git (ni restore, ni checkout).
- Tipos ya existen en `web/src/lib/types.ts`: `PermisoInfo`, `RolAdmin`, `PermisosUsuario`, `UsuarioAdmin`, `UsuarioAsignado`, `EstadoPermisoUsuario`.

## Verificación
`cd web; npx tsc -b; npm run build` sin errores.
