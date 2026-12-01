// Kit global de UI. Las páginas usan SOLO estos componentes (nada de style={{}} ni clases sueltas de input/btn/card).
import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type {
  ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes,
} from 'react'
import './ui.css'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------- Botón ----------
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  // edit = naranja (editar), danger = rojo (eliminar), success = verde (aprobar)
  variant?: 'primary' | 'ghost' | 'danger' | 'edit' | 'success'
  size?: 'sm' | 'md'
  block?: boolean
  loading?: boolean
}
export function Button({ variant = 'primary', size = 'md', block, loading, disabled, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', block && 'w-full', className)}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  )
}

// Botón solo con icono (lucide-react): el texto va en title y aria-label
export function IconButton({ label, size = 'sm', className, ...rest }: ButtonProps & { label: string }) {
  return <Button {...rest} size={size} title={label} aria-label={label} className={cx('btn-icon', className)} />
}

// ---------- Campo (label + control + ayuda/error) ----------
type FieldProps = { label?: string; hint?: string; error?: string; id: string; children: ReactNode }
function Field({ label, hint, error, id, children }: FieldProps) {
  return (
    <div className="ui-field">
      {label && <label className="ui-label" htmlFor={id}>{label}</label>}
      {children}
      {error ? <span className="ui-error">{error}</span> : hint && <span className="ui-hint">{hint}</span>}
    </div>
  )
}

type Extra = { label?: string; hint?: string; error?: string }

export function Input({ label, hint, error, id, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & Extra) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} id={fid}>
      <input id={fid} {...rest} className={cx('input', error && 'input-invalid', className)} />
    </Field>
  )
}

export function Textarea({ label, hint, error, id, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & Extra) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} id={fid}>
      <textarea id={fid} rows={3} {...rest} className={cx('input', error && 'input-invalid', className)} />
    </Field>
  )
}

export type Opcion = { value: string | number; label: string }
type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & Extra & { options: Opcion[]; placeholder?: string }
export function Select({ label, hint, error, id, options, placeholder, className, ...rest }: SelectProps) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} id={fid}>
      <select id={fid} {...rest} className={cx('input', error && 'input-invalid', className)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  )
}

// Rejilla de formulario: columnas responsivas (1 en móvil)
export function FormGrid({ cols = 2, children }: { cols?: 1 | 2 | 3 | 4; children: ReactNode }) {
  return <div className={`ui-form-grid cols-${cols}`}>{children}</div>
}

// ---------- Tipografía ----------
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="ui-page-header">
      <div>
        <h1 className="ui-title">{title}</h1>
        {subtitle && <p className="ui-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ui-actions">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="ui-section-title">
      <div>
        <h2>{title}</h2>
        {subtitle && <p className="ui-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ui-actions">{actions}</div>}
    </div>
  )
}

// ---------- Contenedores ----------
export type StatCardProps = {
  label: string
  value: ReactNode
  hint?: ReactNode
  highlight?: boolean
  active?: boolean
  onClick?: () => void
  className?: string
}

export function StatCard({
  label,
  value,
  hint,
  highlight,
  active,
  onClick,
  className,
}: StatCardProps) {
  const content = (
    <>
      <span className="ui-stat-label">{label}</span>
      <span className="ui-stat-value">{value}</span>
      {hint && <span className="ui-stat-hint">{hint}</span>}
    </>
  )

  const classes = cx(
    'ui-stat-card',
    highlight && 'ui-stat-highlight',
    active && 'ui-stat-active',
    onClick && 'ui-stat-clickable',
    className
  )

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        aria-pressed={active ? 'true' : 'false'}
      >
        {content}
      </button>
    )
  }

  return <div className={classes}>{content}</div>
}

export function Card({ title, subtitle, actions, footer, padded = true, className, children }: {
  title?: string; subtitle?: string; actions?: ReactNode; footer?: ReactNode
  padded?: boolean; className?: string; children: ReactNode
}) {
  return (
    <section className={cx('card', !padded && 'card-flush', className)}>
      {title && <SectionTitle title={title} subtitle={subtitle} actions={actions} />}
      {children}
      {footer && <div className="ui-card-footer">{footer}</div>}
    </section>
  )
}

export function Alert({ type = 'error', className, children, onClose }: {
  type?: 'error' | 'ok' | 'warning'; className?: string; children: ReactNode; onClose?: () => void
}) {
  if (!children) return null
  const alertClass = type === 'ok' ? 'alert-ok' : type === 'warning' ? 'alert-warning' : 'alert-error'
  return (
    <div className={cx(alertClass, 'ui-alert', className)} role={type === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onClose && <button type="button" className="ui-alert-close" aria-label="Cerrar" onClick={onClose}>×</button>}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'ok' | 'danger' | 'warning' | 'accent'; children: ReactNode }) {
  return <span className={cx('badge', tone !== 'neutral' && `badge-${tone}`)}>{children}</span>
}

export function Spinner({ small }: { small?: boolean }) {
  return <span className={cx('ui-spinner', small && 'ui-spinner-sm')} aria-hidden="true" />
}

export function Loading({ text = 'Cargando...' }: { text?: string }) {
  return <div className="ui-loading"><Spinner /> <span>{text}</span></div>
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="ui-empty">
      <p className="ui-empty-title">{title}</p>
      {description && <p className="ui-subtitle">{description}</p>}
      {action}
    </div>
  )
}

// vertical: menú lateral (p. ej. módulos de Admin)
export function Tabs<T extends string>({ tabs, value, onChange, vertical = false }: { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void; vertical?: boolean }) {
  // Con más de 3 pestañas, en celular se muestra un menú desplegable en vez de la fila (CSS: .tabs-menu)
  const muchas = tabs.length > 3
  return (
    <>
      {muchas && <TabsMenu tabs={tabs} value={value} onChange={onChange} />}
      <div className={cx('tabs', vertical && 'tabs-vertical', muchas && 'tabs-many')} role="tablist" aria-orientation={vertical ? 'vertical' : 'horizontal'}>
        {tabs.map((t) => (
          <button key={t.value} type="button" role="tab" aria-selected={t.value === value}
            className={cx('tab', t.value === value && 'tab-active')} onClick={() => onChange(t.value)}>
            {t.label}
          </button>
        ))}
      </div>
    </>
  )
}

// Menú propio (el <select> nativo no se puede estilizar al abrirse)
function TabsMenu<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc) }
  }, [abierto])
  const actual = tabs.find((t) => t.value === value)?.label ?? ''
  return (
    <div className="tabs-menu" ref={ref}>
      <button type="button" className={cx('tabs-menu-btn', abierto && 'tabs-menu-btn-open')} aria-haspopup="listbox" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        <span>{actual}</span>
        <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" className="tabs-menu-chevron" />
      </button>
      {abierto && (
        <ul className="tabs-menu-list" role="listbox">
          {tabs.map((t) => (
            <li key={t.value} role="option" aria-selected={t.value === value}>
              <button type="button" className={cx('tabs-menu-item', t.value === value && 'tabs-menu-item-active')} onClick={() => { onChange(t.value); setAbierto(false) }}>
                <span>{t.label}</span>
                {t.value === value && <Check size={16} strokeWidth={2} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- Modales ----------
export function Modal({ open, title, subtitle, onClose, footer, size = 'md', children }: {
  open: boolean; title: string; subtitle?: string; onClose: () => void
  footer?: ReactNode; size?: 'sm' | 'md' | 'lg'; children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="ui-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`ui-modal ui-modal-${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="ui-modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="ui-subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="ui-alert-close" aria-label="Cerrar" onClick={onClose}>×</button>
        </div>
        <div className="ui-modal-body">{children}</div>
        {footer && <div className="ui-modal-footer">{footer}</div>}
      </div>
    </div>
  )
}

// Reemplaza a window.confirm
export function ConfirmModal({ open, title, message, confirmText = 'Confirmar', danger, loading, onConfirm, onClose }: {
  open: boolean; title: string; message: ReactNode; confirmText?: string
  danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void
}) {
  return (
    <Modal open={open} title={title} onClose={onClose} size="sm"
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={loading}>Cancelar</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmText}</Button>
      </>}>
      <p>{message}</p>
    </Modal>
  )
}
