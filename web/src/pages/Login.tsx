import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Alert, Button, Input } from '../components/ui'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setCargando(true)
    try {
      await login(email, password)
      navigate('/')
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
            “La elegancia reside en la autenticidad y en la sutileza de cada corte.”
          </p>
          <span className="auth-panel-tagline">
            <Sparkles size={18} strokeWidth={1.5} className="inline-icon" aria-hidden="true" />
            <span>Colección Permanente · 2026</span>
          </span>
        </div>

        <div className="auth-panel-form">
          <div className="auth-form-header">
            <h1 className="auth-form-title">Iniciar sesión</h1>
            <p className="auth-form-subtitle">Ingresa a tu cuenta para continuar con tu compra en Vicky</p>
          </div>

          {error && <Alert type="error" onClose={() => setError(null)}>{error}</Alert>}

          <form onSubmit={handleSubmit} className="form-group">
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
              <span>Iniciar sesión</span>
              {!cargando && <ArrowRight size={18} strokeWidth={1.5} className="btn-icon" aria-hidden="true" />}
            </Button>
          </form>

          <p className="muted text-center mt-4">
            ¿No tienes una cuenta? <Link to="/registro">Regístrate aquí</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
