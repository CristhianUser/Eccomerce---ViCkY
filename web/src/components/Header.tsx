import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Menu, ShoppingBag, User, X } from 'lucide-react'
import { Button } from './ui'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { Can } from './Can'

export function Header() {
  const { me, logout, puede } = useAuth()
  const { items } = useCart()
  const navigate = useNavigate()
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)

  const totalItems = items.reduce((acc, item) => acc + item.cantidad, 0)

  const handleLogout = () => {
    logout()
    navigate('/')
    setMenuMovilAbierto(false)
  }

  const puedeAdmin =
    puede('PRODUCTO_VER') ||
    puede('USUARIO_LISTAR') ||
    puede('PERMISOS_GESTIONAR')

  return (
    <>
      <div className="announcement-bar">
        Envío gratis desde S/ 199 · Cambios en 30 días
      </div>

      <header className="header">
        <div className="header-inner container">
          <div className="header-left">
            <button
              type="button"
              className="mobile-menu-toggle"
              aria-label={menuMovilAbierto ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setMenuMovilAbierto((v) => !v)}
            >
              {menuMovilAbierto ? (
                <X size={20} strokeWidth={1.5} className="header-icon" aria-hidden="true" />
              ) : (
                <Menu size={20} strokeWidth={1.5} className="header-icon" aria-hidden="true" />
              )}
            </button>

            <Link to="/" className="brand-logo" onClick={() => setMenuMovilAbierto(false)}>
              VICKY
            </Link>

            <nav className="header-nav" aria-label="Navegación principal">
              <Link to="/" className="nav-link">
                Catálogo
              </Link>
              <Can permiso={'PEDIDO_VER'}>
                <Link to="/mis-pedidos" className="nav-link">
                  Mis pedidos
                </Link>
              </Can>
              {puedeAdmin && (
                <Link to="/admin" className="nav-link">
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="header-right">
            <Link to="/carrito" className="cart-button-link" aria-label="Ver bolsa de compras">
              <ShoppingBag size={20} strokeWidth={1.5} className="header-icon" aria-hidden="true" />
              <span className="cart-label">Bolsa</span>
              {totalItems > 0 && <span className="cart-badge-count">{totalItems}</span>}
            </Link>

            {me ? (
              <div className="user-menu">
                <span className="user-name">
                  <User size={18} strokeWidth={1.5} className="inline-icon" aria-hidden="true" />
                  <span>{me.nombreCompleto || me.email}</span>
                </span>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </Button>
              </div>
            ) : (
              <div className="auth-links">
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  <User size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />
                  <span>Iniciar sesión</span>
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate('/registro')}>
                  Registrarse
                </Button>
              </div>
            )}
          </div>
        </div>

        {menuMovilAbierto && (
          <nav className="mobile-nav-panel container" aria-label="Navegación móvil">
            <Link to="/" className="nav-link" onClick={() => setMenuMovilAbierto(false)}>
              Catálogo
            </Link>
            <Can permiso={'PEDIDO_VER'}>
              <Link to="/mis-pedidos" className="nav-link" onClick={() => setMenuMovilAbierto(false)}>
                Mis pedidos
              </Link>
            </Can>
            {puedeAdmin && (
              <Link to="/admin" className="nav-link" onClick={() => setMenuMovilAbierto(false)}>
                Admin
              </Link>
            )}
            {me ? (
              <div className="mt-2">
                <Button variant="ghost" size="sm" block onClick={handleLogout}>
                  <LogOut size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />
                  <span>Cerrar sesión ({me.nombreCompleto || me.email})</span>
                </Button>
              </div>
            ) : (
              <div className="mobile-auth">
                <Button variant="ghost" size="sm" block onClick={() => { setMenuMovilAbierto(false); navigate('/login') }}>
                  <User size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />
                  <span>Iniciar sesión</span>
                </Button>
                <Button variant="primary" size="sm" block onClick={() => { setMenuMovilAbierto(false); navigate('/registro') }}>
                  Registrarse
                </Button>
              </div>
            )}
          </nav>
        )}
      </header>
    </>
  )
}
