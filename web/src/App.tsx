import { Routes, Route } from 'react-router-dom'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { Catalogo } from './pages/Catalogo'
import { Carrito } from './pages/Carrito'
import { Login } from './pages/Login'
import { Registro } from './pages/Registro'
import { MisPedidos } from './pages/MisPedidos'
import AdminPage from './pages/admin/AdminPage'

export default function App() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="container main-content">
        <Routes>
          <Route path="/" element={<Catalogo />} />
          <Route path="/carrito" element={<Carrito />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/mis-pedidos" element={<MisPedidos />} />
          <Route path="/admin/*" element={<AdminPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}
