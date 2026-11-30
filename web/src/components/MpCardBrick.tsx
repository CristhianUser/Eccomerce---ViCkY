import { useEffect, useRef, useState } from 'react'
import { Alert, Loading } from './ui'

export interface MpCardBrickProps {
  amount: number
  email?: string
  onSubmit: (cardData: unknown) => Promise<void>
}

interface MpBrickController {
  unmount: () => void
}

interface MpBrickSettings {
  initialization: {
    amount: number
    payer?: {
      email?: string
    }
  }
  callbacks: {
    onReady?: () => void
    onSubmit: (cardData: unknown) => Promise<void>
    onError?: (error: unknown) => void
  }
  customization?: Record<string, unknown>
}

interface MpBricks {
  create: (brick: string, containerId: string, settings: MpBrickSettings) => Promise<MpBrickController>
}

interface MercadoPagoInstance {
  bricks: () => MpBricks
}

interface MercadoPagoConstructor {
  new (publicKey: string, options?: { locale?: string }): MercadoPagoInstance
}

declare global {
  interface Window {
    MercadoPago?: MercadoPagoConstructor
  }
}

let mpScriptPromise: Promise<void> | null = null

function loadMercadoPagoScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.MercadoPago) {
    return Promise.resolve()
  }

  if (!mpScriptPromise) {
    mpScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://sdk.mercadopago.com/js/v2"]'
      )
      if (existing) {
        if (window.MercadoPago) {
          resolve()
          return
        }
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener('error', (e) => reject(e), { once: true })
        return
      }

      const script = document.createElement('script')
      script.src = 'https://sdk.mercadopago.com/js/v2'
      script.async = true
      script.onload = () => resolve()
      script.onerror = (e) => {
        mpScriptPromise = null
        reject(e)
      }
      document.body.appendChild(script)
    })
  }

  return mpScriptPromise
}

export function MpCardBrick({ amount, email, onSubmit }: MpCardBrickProps) {
  const publicKey = import.meta.env.VITE_MP_PUBLIC_KEY
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const containerId = 'cardPaymentBrick_container'

  const onSubmitRef = useRef(onSubmit)
  onSubmitRef.current = onSubmit

  useEffect(() => {
    if (!publicKey) return

    let cancelado = false
    let controller: MpBrickController | null = null

    setCargando(true)
    setErrorCarga(null)

    loadMercadoPagoScript()
      .then(async () => {
        if (cancelado) return

        if (!window.MercadoPago) {
          throw new Error('El SDK de Mercado Pago no está disponible')
        }

        const mp = new window.MercadoPago(publicKey, { locale: 'es-PE' })
        const createdController = await mp.bricks().create('cardPayment', containerId, {
          initialization: {
            amount,
            payer: email ? { email } : undefined,
          },
          customization: {
            visual: {
              hideFormTitle: true,
              style: {
                theme: 'flat',
                customVariables: {
                  baseColor: '#e8590c',
                  baseColorFirstVariant: '#c2410c',
                  baseColorSecondVariant: '#f4a26b',
                  textPrimaryColor: '#0c0c0c',
                  textSecondaryColor: '#5f5b56',
                  inputBackgroundColor: '#ffffff',
                  formBackgroundColor: '#ffffff',
                  outlinePrimaryColor: '#e0ddd8',
                  buttonTextColor: '#ffffff',
                  errorColor: '#c0392b',
                  successColor: '#2e7d47',
                  fontSizeSmall: '13px',
                  fontSizeMedium: '15px',
                  fontWeightSemiBold: '600',
                  borderRadiusSmall: '6px',
                  borderRadiusMedium: '10px',
                  borderRadiusLarge: '12px',
                  formPadding: '0px',
                  inputVerticalPadding: '12px',
                  inputHorizontalPadding: '14px',
                },
              },
            },
          },
          callbacks: {
            onReady: () => {
              if (!cancelado) {
                setCargando(false)
              }
            },
            onSubmit: (cardData: unknown) => {
              return onSubmitRef.current(cardData)
            },
            onError: (err: unknown) => {
              console.error('Error en Mercado Pago Brick:', err)
            },
          },
        })

        if (cancelado) {
          try {
            createdController.unmount()
          } catch (e) {
            console.error('Error al desmontar Brick:', e)
          }
        } else {
          controller = createdController
        }
      })
      .catch((err) => {
        if (!cancelado) {
          console.error('Error al inicializar Brick de Mercado Pago:', err)
          setCargando(false)
          setErrorCarga(err instanceof Error ? err.message : 'Error al cargar el pago con tarjeta')
        }
      })

    return () => {
      cancelado = true
      if (controller) {
        try {
          controller.unmount()
        } catch (e) {
          console.error('Error al desmontar Brick de Mercado Pago:', e)
        }
      }
    }
  }, [amount, email, publicKey])

  if (!publicKey) {
    return <Alert type="error">El pago con tarjeta no está configurado</Alert>
  }

  return (
    <div className="mp-card-brick-wrapper">
      <h4 className="cart-section-title">Tarjeta de crédito o débito</h4>
      {cargando && <Loading text="Cargando pago con tarjeta..." />}
      {errorCarga && <Alert type="error">{errorCarga}</Alert>}
      <div
        id={containerId}
        style={cargando ? { opacity: 0, height: 0, overflow: 'hidden' } : undefined}
      />
    </div>
  )
}
