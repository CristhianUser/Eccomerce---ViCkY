import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Image as ImageIcon, MessageCircle, Send, X } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { ChatMensaje, ChatResponse, ProductoChat } from '../lib/types'
import './ChatBot.css'

interface ChatItem {
  id: string
  rol: 'user' | 'model'
  texto: string
  productos?: ProductoChat[]
  esBienvenida?: boolean
  esError?: boolean
}

const MENSAJE_BIENVENIDA = 'Hola 👋 Soy Vicky. Pregúntame por stock, tallas o colores, o cuéntame a dónde vas (fiesta, disco, cita, trabajo…) y te armo un outfit.'

export function ChatBot() {
  const [abierto, setAbierto] = useState(false)
  const [input, setInput] = useState('')
  const [cargando, setCargando] = useState(false)
  const [mensajes, setMensajes] = useState<ChatItem[]>(() => [
    {
      id: 'bienvenida',
      rol: 'model',
      texto: MENSAJE_BIENVENIDA,
      esBienvenida: true,
    },
  ])

  const inputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Foco al input al abrir
  useEffect(() => {
    if (abierto) {
      inputRef.current?.focus()
    }
  }, [abierto])

  // Cerrar con Escape
  useEffect(() => {
    if (!abierto) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [abierto])

  // Desplazar automáticamente hacia abajo
  useEffect(() => {
    if (abierto) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [mensajes, cargando, abierto])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const textoLimpio = input.trim()
    if (!textoLimpio || cargando) return

    // Limitar a 500 caracteres según especificación
    const mensajeAEnviar = textoLimpio.slice(0, 500)

    // Historial: últimos 6 mensajes reales (sin la bienvenida ni errores), con rol 'user'/'model'
    const historialValido = mensajes
      .filter((m) => !m.esBienvenida && !m.esError)
      .slice(-6)
      .map((m): ChatMensaje => ({ rol: m.rol, texto: m.texto }))

    const idUsuario = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
    const nuevoMensajeUsuario: ChatItem = {
      id: idUsuario,
      rol: 'user',
      texto: mensajeAEnviar,
    }

    setMensajes((prev) => [...prev, nuevoMensajeUsuario])
    setInput('')
    setCargando(true)

    try {
      const res = await api<ChatResponse>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          mensaje: mensajeAEnviar,
          historial: historialValido,
        }),
      })

      const idAsistente = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 1)
      const nuevoMensajeAsistente: ChatItem = {
        id: idAsistente,
        rol: 'model',
        texto: res.respuesta,
        productos: res.productos,
      }
      setMensajes((prev) => [...prev, nuevoMensajeAsistente])
    } catch (err) {
      const textoError = err instanceof ApiError ? err.message : 'Error inesperado'
      const idError = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 1)
      const nuevoMensajeError: ChatItem = {
        id: idError,
        rol: 'model',
        texto: textoError,
        esError: true,
      }
      setMensajes((prev) => [...prev, nuevoMensajeError])
    } finally {
      setCargando(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="chatbot-toggle-btn"
        aria-label={abierto ? 'Cerrar chat de stock' : 'Abrir chat de stock'}
        aria-expanded={abierto}
        onClick={() => setAbierto((prev) => !prev)}
      >
        {abierto ? (
          <X size={24} strokeWidth={2} aria-hidden="true" />
        ) : (
          <MessageCircle size={24} strokeWidth={2} aria-hidden="true" />
        )}
      </button>

      {abierto && (
        <section
          className="chatbot-panel"
          role="dialog"
          aria-label="Chat de consultas de stock"
        >
          <header className="chatbot-header">
            <div className="chatbot-header-info">
              <h2 className="chatbot-header-title">Consultas de Stock</h2>
              <span className="chatbot-header-subtitle">En línea · Respuesta automática</span>
            </div>
            <button
              type="button"
              className="chatbot-close-btn"
              aria-label="Cerrar chat"
              onClick={() => setAbierto(false)}
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </header>

          <div className="chatbot-messages">
            {mensajes.map((m) => {
              const esUsuario = m.rol === 'user'
              return (
                <div
                  key={m.id}
                  className={`chatbot-msg-group ${esUsuario ? 'chatbot-msg-group-user' : 'chatbot-msg-group-assistant'}`}
                >
                  <div
                    className={`chatbot-bubble ${
                      esUsuario
                        ? 'chatbot-bubble-user'
                        : m.esError
                          ? 'chatbot-bubble-error'
                          : 'chatbot-bubble-assistant'
                    }`}
                  >
                    {m.texto}
                  </div>

                  {!esUsuario && m.productos && m.productos.length > 0 && (
                    <div
                      className="chatbot-products-list"
                      role="list"
                      aria-label="Productos encontrados"
                    >
                      {m.productos.map((prod) => {
                        const enStock = prod.stock > 0
                        const clave = prod.codigoVariante || `${prod.idProducto}-${prod.talla}-${prod.color}`
                        return (
                          <Link to={`/producto/${prod.idProducto}`} key={clave} className="chatbot-product-card" role="listitem">
                            {prod.foto ? (
                              <img
                                src={prod.foto}
                                alt={prod.nombre}
                                className="chatbot-product-img"
                                loading="lazy"
                              />
                            ) : (
                              <div className="chatbot-product-no-img" aria-hidden="true">
                                <ImageIcon size={18} strokeWidth={1.5} />
                              </div>
                            )}
                            <div className="chatbot-product-details">
                              <span className="chatbot-product-name" title={prod.nombre}>
                                {prod.nombre}
                              </span>
                              <span className="chatbot-product-variant">
                                {prod.talla} · {prod.color}
                              </span>
                              <div className="chatbot-product-bottom">
                                <span className="chatbot-product-price">
                                  S/ {prod.precio.toFixed(2)}
                                </span>
                                <span
                                  className={`chatbot-stock-tag ${
                                    enStock ? 'chatbot-stock-in' : 'chatbot-stock-out'
                                  }`}
                                >
                                  {enStock ? `${prod.stock} en stock` : 'Agotado'}
                                </span>
                              </div>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}

            {cargando && (
              <div className="chatbot-msg-group chatbot-msg-group-assistant">
                <div className="chatbot-bubble chatbot-bubble-assistant">
                  <span className="chatbot-typing">Escribiendo…</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} aria-hidden="true" />
          </div>

          <footer className="chatbot-footer">
            <form onSubmit={handleSubmit} className="chatbot-form">
              <input
                ref={inputRef}
                type="text"
                className="chatbot-input"
                placeholder="Pregunta por un producto o talla..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={cargando}
                aria-label="Mensaje para el asistente de stock"
                maxLength={500}
              />
              <button
                type="submit"
                className="chatbot-send-btn"
                disabled={cargando || !input.trim()}
                aria-label="Enviar mensaje"
              >
                <Send size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </form>
          </footer>
        </section>
      )}
    </>
  )
}
