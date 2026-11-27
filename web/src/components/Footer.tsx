import { Link } from 'react-router-dom'
import { Clock, RefreshCw, ShieldCheck, Truck } from 'lucide-react'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h3 className="footer-brand">VICKY</h3>
            <p className="footer-desc">
              Diseño atemporal y piezas esenciales creadas con los mejores tejidos. Moda consciente
              inspirada en la calidez mediterránea y pensada para acompañarte temporada tras temporada.
            </p>
          </div>

          <div>
            <h4 className="footer-title">Tienda</h4>
            <ul className="footer-links">
              <li><Link to="/">Catálogo completo</Link></li>
              <li><Link to="/">Nueva colección</Link></li>
              <li><Link to="/">Básicos atemporales</Link></li>
              <li><Link to="/carrito">Bolsa de compra</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-title">Ayuda & Servicios</h4>
            <ul className="footer-links">
              <li>
                <a href="#envios" onClick={(e) => e.preventDefault()} className="footer-link-with-icon">
                  <Truck size={18} strokeWidth={1.5} className="footer-icon" aria-hidden="true" />
                  <span>Envíos y entregas</span>
                </a>
              </li>
              <li>
                <a href="#cambios" onClick={(e) => e.preventDefault()} className="footer-link-with-icon">
                  <RefreshCw size={18} strokeWidth={1.5} className="footer-icon" aria-hidden="true" />
                  <span>Cambios en 30 días</span>
                </a>
              </li>
              <li>
                <a href="#garantia" onClick={(e) => e.preventDefault()} className="footer-link-with-icon">
                  <ShieldCheck size={18} strokeWidth={1.5} className="footer-icon" aria-hidden="true" />
                  <span>Garantía de calidad</span>
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-title">Atención al cliente</h4>
            <div className="footer-service-info">
              <Clock size={18} strokeWidth={1.5} className="footer-icon" aria-hidden="true" />
              <span>Lunes a Sábado: 9:00 a 19:00</span>
            </div>
            <p className="muted mt-2">Soporte personalizado para tus consultas y compras.</p>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {currentYear} VICKY. Todos los derechos reservados.</p>
          <p>Términos y condiciones · Política de privacidad</p>
        </div>
      </div>
    </footer>
  )
}
