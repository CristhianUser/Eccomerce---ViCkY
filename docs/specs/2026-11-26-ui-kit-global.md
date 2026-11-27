# Spec: migrar las páginas al kit global de UI

Objetivo: que ninguna página arme estilos a mano. Todo input, select, card, título, subtítulo, alerta, badge, tabs, modal y botón sale de `web/src/components/ui/index.tsx` (ya existe, NO editarlo, NO editar `ui.css`).

## Kit disponible (`import { ... } from '../components/ui'` o `'../../components/ui'`)
- `Button` props: `variant?: 'primary'|'ghost'|'danger'` (default primary), `size?: 'sm'|'md'`, `block?`, `loading?` + props de `<button>` (default `type="button"`; en forms pasar `type="submit"`).
- `Input`, `Textarea`: `label?`, `hint?`, `error?` + props nativas. Ya incluyen el `<label>` (no envolver en `.form-group`).
- `Select`: `label?`, `hint?`, `error?`, `options: {value,label}[]`, `placeholder?` (agrega `<option value="">`) + props nativas.
- `FormGrid cols={1|2|3|4}`: rejilla responsiva para formularios.
- `PageHeader title subtitle? actions?` → `<h1>` de la página. `SectionTitle title subtitle? actions?` → `<h2>`.
- `Card title? subtitle? actions? footer? padded?` (padded=false para tablas a sangre).
- `Alert type='error'|'ok' onClose?` (no renderiza si `children` vacío).
- `Badge tone='neutral'|'ok'|'danger'|'warning'|'accent'`.
- `Tabs tabs={[{value,label}]} value onChange`.
- `Loading text?`, `Spinner`, `EmptyState title description? action?`.
- `Modal open title subtitle? onClose footer? size='sm'|'md'|'lg'`; `ConfirmModal open title message confirmText? danger? loading? onConfirm onClose`.

## Reglas
1. Cero `style={{...}}` en páginas. Si falta un estilo de layout de esa página, agregar una clase en el CSS de tu reparto (abajo), nunca inline.
2. Cero `className="input"`, `"btn ..."`, `"card"`, `"alert-..."`, `"badge"`, `"tabs"`, `<h1>` sueltos: usar el componente.
3. No cambiar lógica, llamadas a `api()`, tipos ni `<Can>` (todo botón de acción sigue dentro de `<Can>`).
4. Sin librerías nuevas. TypeScript estricto, sin `any`. Texto en español.
5. Confirmaciones destructivas → `ConfirmModal` (nada de estados "Confirmar/Cancelar" en línea ni `window.confirm`).
6. Formularios largos secundarios pueden ir en `Modal` (ver reparto).

## Reparto (archivos distintos)
**g-front (Gemini 3.8)**: `src/pages/Catalogo.tsx`, `Carrito.tsx`, `Login.tsx`, `Registro.tsx`, `MisPedidos.tsx`, `src/components/Header.tsx`, y `src/index.css` (puede agregar clases de layout y borrar las que queden sin uso).
- Carrito: "Agregar nuevo método de pago" se abre en un `Modal`. "Vaciar carrito" usa `ConfirmModal`.
- Catálogo: filtros con `Input`/`Select` dentro de `.catalog-filters`; vacío → `EmptyState`; carga → `Loading`.
- MisPedidos: sin pedidos → `EmptyState` con botón "Ir al catálogo".

**g-front-2 (Gemini 4 Argon)**: solo `src/pages/admin/AdminPage.tsx`, `Productos.tsx`, `Usuarios.tsx`, y un CSS nuevo `src/pages/admin/admin.css` (importarlo en AdminPage) si necesita clases de layout. NO tocar `index.css`.
- AdminPage: `PageHeader` "Administración" + `Tabs`.
- Productos: "Crear producto" en un `Modal` abierto desde un botón en las `actions` de la Card de productos. "Agregar variante" en un `Modal` abierto desde las `actions` de la Card de variantes. Eliminar variante → `ConfirmModal danger`.
- Usuarios: "Crear administrador" en un `Modal` desde las `actions` de la Card de usuarios (dentro de `<Can permiso="ADMIN_CREAR">`).

## Verificación
`cd web && npx tsc -b && npx vite build` sin errores, y `grep -rn "style={{" src/pages src/components/Header.tsx` vacío. Claude revisa el `git diff` (repo sin commits: revisar archivos) y prueba en el navegador.
