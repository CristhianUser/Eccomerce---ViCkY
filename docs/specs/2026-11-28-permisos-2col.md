# Spec: Admin → Permisos en dos columnas

## Objetivo
Reescribir `web/src/pages/admin/Permisos.tsx` (y su CSS en `web/src/pages/admin/admin.css`, clases `perm-*`) para:
- **Quitar** las pestañas "Por rol / Por usuario" (`Tabs`, estado `modo`) y todo el modo por rol/por usuario.
- **Columna izquierda** (una sola columna): una `Card` por módulo (agrupar `catalogo` por `modulo`, orden del catálogo) apiladas. Cada permiso es una fila botón seleccionable (`<button type="button">`, `aria-pressed`) con `Badge` del código + descripción. La seleccionada resaltada (borde/fondo de acento). Por defecto se selecciona el primer permiso. En el `actions` de cada Card un `Badge` con el n.º de permisos del módulo.
- **Columna derecha** (sticky `top: 1rem`): detalle del permiso seleccionado:
  1. Encabezado: código, descripción y módulo.
  2. `Card` "Roles con este permiso": un checkbox por cada rol de `GET /admin/roles` (marcado si `rol.permisos` incluye el código). Al cambiar un checkbox → `PUT /admin/roles/{idRol}/permisos` con `{permisos: <lista del rol con el código agregado/quitado>}`; actualizar `roles` con la respuesta (`RolAdmin`) y recargar asignaciones. El checkbox de ADMIN para `PERMISOS_GESTIONAR` va deshabilitado.
  3. `Card` "Usuarios": buscador (input) por nombre/email, filtro simple de dos botones "Con el permiso" (default) / "Todos". Cada usuario: nombre, email, roles como `Badge` neutral, y un control segmentado (reusar estilo `perm-seg` existente) **Según rol / Permitir / Denegar** con su `estado`. Badge de resultado: `tiene` → ok "Tiene acceso" (con texto "por rol" / "otorgado"), si no → neutral "Sin acceso" o danger "Denegado". Cambiar el segmento → `PUT /admin/users/{idUser}/permisos/{codigo}` body `{estado}` → reemplazar ese usuario en la lista con la respuesta. Botón pequeño "Roles" por usuario que abre `Modal` con checkboxes de roles (nombres de `GET /admin/roles`) y Guardar → `PUT /admin/users/{idUser}/roles` body `{roles: string[]}` (mínimo uno), luego recargar asignaciones.
- Errores → `Alert type="error"`; éxito → `Alert type="ok"` breve. Cargando → `Loading`. Sin usuarios → `EmptyState`.

## Contrato API (prefijo ya lo pone `api()`)
- `GET /admin/permisos/catalogo` → `PermisoInfo[]`
- `GET /admin/roles` → `RolAdmin[]`
- `GET /admin/permisos/{codigo}/asignaciones` → `AsignacionesPermiso` `{codigo, rolesConPermiso: RolAdmin[], usuarios: UsuarioAsignado[]}`. Usuarios vienen todos, primero los que `tiene`.
- `PUT /admin/users/{idUser}/permisos/{codigo}` body `{estado: 'rol'|'permitir'|'denegar'}` → `UsuarioAsignado`
- `PUT /admin/roles/{idRol}/permisos` body `{permisos: string[]}` → `RolAdmin`
- `PUT /admin/users/{idUser}/roles` body `{roles: string[]}` → (ignorar respuesta, recargar asignaciones)
Tipos ya en `web/src/lib/types.ts`: `PermisoInfo`, `RolAdmin`, `EstadoPermisoUsuario`, `UsuarioAsignado`, `AsignacionesPermiso`. Borrar el `type EstadoPermisoUsuario` local de Permisos.tsx e importarlo de types. `/admin/users` y `/admin/users/{id}/permisos` ya no se usan aquí.

## Layout / CSS (lo más importante para el usuario)
- `.perm-2col { display:grid; grid-template-columns: minmax(340px, 440px) minmax(0, 1fr); gap: 1.25rem; align-items: start; }` y a ≤900px una sola columna (la derecha deja de ser sticky).
- Todo con `min-width: 0` para que nada rompa el contenedor; textos largos (emails, códigos) con `overflow-wrap:anywhere`.
- Las Cards de la izquierda: mismo ancho, filas de permiso de la misma altura (padding uniforme), sin `margin-top` extra entre cards (usar `display:flex; flex-direction:column; gap` en el contenedor; la regla global `.card + .card` agrega margen: anularla para `.perm-col > .card + .card` en `admin.css`).
- Lista de usuarios: filas con grid `1fr auto` (info | controles) que en pantallas chicas apila; alto máximo con scroll interno (`max-height: 60vh; overflow:auto`).
- Eliminar del CSS las clases `perm-*` que queden sin uso (perm-modules-grid, perm-layout, perm-user-list, perm-matrix, perm-role-toolbar, etc.) — verificar con grep que no se usen en otro archivo.

## Reglas
- Todo con el kit `web/src/components/ui` (`Card`, `Badge`, `Button`, `Alert`, `Modal`, `Loading`, `EmptyState`). Nada de `alert()`/`confirm()`, ni componentes nuevos fuera de este archivo.
- No tocar `api/`, `types.ts`, `ui.css` ni otros pages. No instalar paquetes.
- Skill: `web/.claude/skills` si existe; si no, ninguna.

## Verificación
`cd web; npx tsc -b; npm run build` sin errores.
