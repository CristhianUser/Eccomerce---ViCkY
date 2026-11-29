import { useEffect, useRef, useState, type FormEvent } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, Search } from 'lucide-react'
import { Button } from './index'

// Mapa global (OpenStreetMap, sin llave) para elegir un punto: clic en el mapa, arrastrar el pin,
// buscar una dirección o usar la ubicación del navegador. Lo usan Sedes (admin) y las direcciones del carrito.
const LIMA: [number, number] = [-12.0464, -77.0428]
const pin = L.divIcon({ className: 'mapa-pin-icono', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] })

export function MapaPin({ lat, lng, onChange, alto = 280 }: {
  lat: number | null; lng: number | null; onChange: (lat: number, lng: number) => void; alto?: number
}) {
  const caja = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const marcador = useRef<L.Marker | null>(null)
  const cambiar = useRef(onChange)
  cambiar.current = onChange
  const [buscar, setBuscar] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    if (!caja.current) return
    const m = L.map(caja.current).setView(lat != null && lng != null ? [lat, lng] : LIMA, lat != null ? 16 : 12)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap',
    }).addTo(m)
    m.on('click', e => cambiar.current(e.latlng.lat, e.latlng.lng))
    mapa.current = m
    return () => { m.remove(); mapa.current = null; marcador.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // El pin sigue a las props: el padre es dueño del valor
  useEffect(() => {
    const m = mapa.current
    if (!m || lat == null || lng == null) return
    if (!marcador.current) {
      marcador.current = L.marker([lat, lng], { icon: pin, draggable: true, keyboard: true, title: 'Ubicación elegida' }).addTo(m)
      marcador.current.on('dragend', () => {
        const p = marcador.current!.getLatLng()
        cambiar.current(p.lat, p.lng)
      })
    } else {
      marcador.current.setLatLng([lat, lng])
    }
    if (!m.getBounds().contains([lat, lng])) m.setView([lat, lng], 16)
  }, [lat, lng])

  const irA = (la: number, lo: number) => {
    cambiar.current(la, lo)
    mapa.current?.setView([la, lo], 17)
  }

  // Nominatim: gratis, máximo 1 búsqueda por segundo; solo se busca al enviar, no al escribir
  const onBuscar = async (e: FormEvent) => {
    e.preventDefault()
    if (buscar.trim().length < 4) return
    setAviso(null)
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pe&q=${encodeURIComponent(buscar)}`)
      const [primero] = (await r.json()) as { lat: string; lon: string }[]
      if (primero) irA(Number(primero.lat), Number(primero.lon))
      else setAviso('No encontramos esa dirección: marca el punto directamente en el mapa.')
    } catch {
      setAviso('No se pudo buscar ahora: marca el punto en el mapa.')
    }
  }

  const miUbicacion = () => {
    if (!navigator.geolocation) return setAviso('Tu navegador no permite obtener la ubicación.')
    navigator.geolocation.getCurrentPosition(
      p => irA(p.coords.latitude, p.coords.longitude),
      () => setAviso('No diste permiso de ubicación: marca el punto en el mapa.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="mapa-pin">
      <form className="mapa-pin-barra" onSubmit={onBuscar}>
        <input className="input" value={buscar} onChange={e => setBuscar(e.target.value)}
          placeholder="Busca calle y distrito, ej. Av. Larco 345 Miraflores" aria-label="Buscar dirección en el mapa" />
        <Button type="submit" variant="ghost" aria-label="Buscar"><Search size={16} /></Button>
        <Button type="button" variant="ghost" onClick={miUbicacion}><LocateFixed size={16} /> Mi ubicación</Button>
      </form>
      <div ref={caja} className="mapa-pin-mapa" style={{ height: alto }} role="application" aria-label="Mapa: haz clic para marcar la ubicación" />
      <p className="mapa-pin-hint">{aviso ?? (lat == null ? 'Haz clic en el mapa para marcar el punto exacto.' : 'Puedes arrastrar el pin para ajustarlo.')}</p>
    </div>
  )
}
