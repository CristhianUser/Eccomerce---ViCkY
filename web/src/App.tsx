import { useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { ChatBot } from './components/ChatBot'
import { Alert, Button, Modal } from './components/ui'
import { Catalogo } from './pages/Catalogo'
import { ProductoDetalle } from './pages/ProductoDetalle'
import { Carrito } from './pages/Carrito'
import { Login } from './pages/Login'
import { Registro } from './pages/Registro'
import { MisPedidos } from './pages/MisPedidos'
import { PagoResultado } from './pages/PagoResultado'
import AdminPage from './pages/admin/AdminPage'

export default function App() {
  const { pathname } = useLocation()
  const [mostrarAvisoDemo, setMostrarAvisoDemo] = useState(() => {
    try {
      return sessionStorage.getItem('vicky_aviso_demo') !== '1'
    } catch {
      return true
    }
  })

  const cerrarAvisoDemo = () => {
    setMostrarAvisoDemo(false)
    try {
      sessionStorage.setItem('vicky_aviso_demo', '1')
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen">
      <Modal
        open={mostrarAvisoDemo}
        size="sm"
        title="Proyecto de portafolio"
        subtitle="Esta tienda es una demostración"
        onClose={cerrarAvisoDemo}
        footer={<Button onClick={cerrarAvisoDemo}>Entendido</Button>}
      >
        <Alert type="warning">
          No realices pagos reales ni ingreses datos confidenciales de tu tarjeta.
        </Alert>
        <p className="muted">
          Para probar la compra usa las tarjetas de prueba de Mercado Pago (Mastercard 5031 7557 3453 0604 o Visa 4009 1753 3280 6176, CVV 123, 11/30, titular APRO). No se cobra dinero real.
        </p>
      </Modal>
      <Header />
      <main className={`container main-content${pathname.startsWith('/admin') ? ' container-wide' : ''}`}>
        <Routes>
          <Route path="/" element={<Catalogo />} />
          <Route path="/producto/:id" element={<ProductoDetalle />} />
          <Route path="/carrito" element={<Carrito />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/mis-pedidos" element={<MisPedidos />} />
          <Route path="/pago/resultado" element={<PagoResultado />} />
          <Route path="/admin/*" element={<AdminPage />} />
        </Routes>
      </main>
      <Footer />
      <ChatBot />
    </div>
  )
}
