import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { code } from './portfolio'

export default function OfficeMap({ rows, edit }) {
  const el = useRef()
  const points = rows.filter((x) => x.latitude != null && x.longitude != null)
  useEffect(() => {
    const map = L.map(el.current).setView([39.1, 27.67], 11)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)
    for (const l of points) {
      const label = document.createElement('span')
      label.textContent = code(l.id) + ' · ' + l.title
      L.circleMarker([l.latitude, l.longitude], {
        color: '#183127',
        fillColor: '#e2b260',
        fillOpacity: 1,
        radius: 10,
      })
        .bindTooltip(label)
        .on('click', () => edit(l))
        .addTo(map)
    }
    if (points.length)
      map.fitBounds(
        points.map((l) => [l.latitude, l.longitude]),
        { maxZoom: 15, padding: [30, 30] },
      )
    return () => map.remove()
  }, [rows])
  return (
    <section className="panel">
      <h3>Portföy haritası</h3>
      <p className="hint">
        {points.length} konum · Kayıt için işarete dokunun. Konum eklemek için ilanın ofis bilgilerine enlem
        ve boylam girin.
      </p>
      <div className="map" ref={el} />
    </section>
  )
}
