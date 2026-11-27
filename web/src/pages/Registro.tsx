import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Alert, Button, Input } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'

export function Registro() {
  const [numDoc, setNumDoc] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (numDoc.trim().length !== 8 || !/^\d{8}$/.test(numDoc.trim())) {
      setError('El documento debe ser un DNI de 8 dígitos.')
      return
    }

    setCargando(true)
    try {
      await api('/auth/signUser', {
        method: 'POST',
        body: JSON.stringify({
          numDoc: numDoc.trim(),
          email: email.trim(),
          password,
        }),
      })

      // Iniciar sesión automáticamente tras el registro exitoso
      try {
        await login(email.trim(), password)
        navigate('/')
      } catch {
        navigate('/login')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-split-card">
        <div className="auth-panel-decorative">
          <span className="auth-panel-brand">VICKY</span>
          <p className="auth-panel-quote">
            “Crea tu cuenta y descubre prendas esenciales diseñadas para una vida en movimiento.”
          </p>
          <span className="auth-panel-tagline">
            <Sparkles size={18} strokeWidth={1.5} className="inline-icon" aria-hidden="true" />
            <span>Colección Permanente · 2026</span>
          </span>
        </div>

        <div className="auth-panel-form">
          <div className="auth-form-header">
            <h1 className="auth-form-title">Crear cuenta</h1>
            <p className="auth-form-subtitle">Regístrate para comprar y gestionar tus pedidos en Vicky</p>
          </div>

          {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

          <form onSubmit={handleSubmit} className="form-group">
            <Input
              id="numDoc"
              label="DNI (8 dígitos)"
              type="text"
              maxLength={8}
              value={numDoc}
              onChange={(e) => setNumDoc(e.target.value.replace(/\D/g, ''))}
              required
              placeholder="12345678"
            />

            <Input
              id="email"
              label="Correo electrónico"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="ejemplo@correo.com"
            />

            <Input
              id="password"
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />

            <Button type="submit" variant="primary" block loading={cargando}>
              <span>Crear cuenta</span>
              {!cargando && <ArrowRight size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />}
            </Button>
          </form>

          <p className="muted text-center mt-4">
            ¿Ya tienes una cuenta? <Link to="/login">Inicia sesión</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
