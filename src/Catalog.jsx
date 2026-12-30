import React, { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, MapPin, Phone, Search, Printer } from 'lucide-react'
import {
  api,
  area,
  categories,
  code,
  deals,
  filterListings,
  locationOf,
  money,
  phone,
  photoUrl,
  statuses,
  whatsapp,
} from './portfolio'

export function Brand() {
  return (
    <a className="brand" href="/">
      <span className="brand-mark">D</span>
      <span>
        DEHİR <em>EMLAK</em>
      </span>
    </a>
  )
}
export function Filters({ value, set, admin = false }) {
  const field = (name, label, options) => (
    <label key={name}>
      {label}
      {options ? (
        <select value={value[name] || ''} onChange={(e) => set({ ...value, [name]: e.target.value })}>
          <option value="">Tümü</option>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input
          type="number"
          min="0"
          placeholder="Sınır yok"
          value={value[name] || ''}
          onChange={(e) => set({ ...value, [name]: e.target.value })}
        />
      )}
    </label>
  )
  return (
    <div className="filters">
      <label className="find">
        <Search size={17} />
        <input
          aria-label="Ara"
          type="search"
          placeholder={
            admin ? 'Başlık, konum, ilan no, mülk sahibi, ada/parsel' : 'Başlık, ilçe, mahalle veya ilan no'
          }
          value={value.q || ''}
          onChange={(e) => set({ ...value, q: e.target.value })}
        />
      </label>
      {admin && field('status', 'Durum', statuses)}
      {field('category', 'Tür', categories)}
      {field('deal', 'İşlem', deals)}
      {field('min', 'En az TL')}
      {field('max', 'En çok TL')}
      {field('area', 'En az m²')}
      <button className="link" type="button" onClick={() => set({})}>
        Temizle
      </button>
    </div>
  )
}

function useCatalog(endpoint) {
  const [state, set] = useState({})
  useEffect(() => {
    let active = true
    api(endpoint)
      .then((data) => {
        if (active) set({ data })
      })
      .catch((e) => {
        if (active) set({ error: e.message })
      })
    return () => {
      active = false
    }
  }, [endpoint])
  return state
}

export function Gallery({ home = false }) {
  const { data, error } = useCatalog('listings' + (home ? '?featured=1' : ''))
  const [filters, set] = useState({})
  const rows = filterListings(data || [], filters)
  return (
    <>
      {!home && <Filters value={filters} set={set} />}
      {rows.length ? (
        <div className="listing-grid">
          {rows.map((l) => (
            <a className="listing-card" href={'/ilan/' + l.id} key={l.id}>
              <div className="listing-image">
                <img src={photoUrl(l.photos[0])} loading="lazy" alt={l.title} />
                <span>
                  {l.deal} · {l.category}
                </span>
              </div>
              <div className="listing-body">
                <p>
                  {locationOf(l)} · {area(l.area)}
                </p>
                <h3>{l.title}</h3>
                <div>
                  <strong>{money(l.price)}</strong>
                  <ArrowUpRight size={18} />
                </div>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="empty">
          <strong>
            {error
              ? 'Portföye şu anda ulaşılamıyor.'
              : !data
                ? 'İlanlar yükleniyor…'
                : data.length
                  ? 'Bu filtrelere uygun ilan bulunamadı.'
                  : 'Şu anda yayında ilanımız yok.'}
          </strong>
          {(error || data) && (
            <>
              <p>Aradığınız mülkü bize anlatın. Size uygun fırsatlar için görüşelim.</p>
              <a className="button primary" href={whatsapp()}>
                WhatsApp’tan yazın <ArrowUpRight size={16} />
              </a>
            </>
          )}
        </div>
      )}
    </>
  )
}

export function Detail({ item: l, preview = false }) {
  const [index, set] = useState(0)
  const photos = preview ? l.photos : l.photos.map(photoUrl)
  const specs = {
    'İlan no': l.id ? code(l.id) : 'Yeni kayıt',
    Alan: l.area && area(l.area),
    Tapu: l.deed,
    İmar: l.zoning,
    ...l.features,
  }
  return (
    <article className="detail">
      <div>
        {photos.length > 0 && (
          <>
            <img className="main-photo" alt={l.title} src={photos[index] || photos[0]} />
            <div className="thumbs">
              {photos.map((src, i) => (
                <button type="button" key={src} onClick={() => set(i)} aria-pressed={index === i}>
                  <img src={src} alt={'Fotoğraf ' + (i + 1)} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div>
        <span className="eyebrow dark">
          {l.deal} · {l.category}
        </span>
        <h1>{l.title}</h1>
        <p className="inline">
          <MapPin size={16} />
          {locationOf(l)}
        </p>
        <strong className="price">{money(l.price)}</strong>
        <dl>
          {Object.entries(specs)
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        <p className="description">{l.description}</p>
        {!preview && (
          <div className="actions">
            <a
              className="button primary"
              href={whatsapp('Merhaba, ' + code(l.id) + ' numaralı ilan hakkında bilgi almak istiyorum.')}
            >
              WhatsApp’tan yazın
            </a>
            <a href={'tel:' + phone} className="button secondary">
              <Phone size={16} />
              Ara
            </a>
            <button className="link inline" onClick={() => window.print()}>
              <Printer size={16} />
              Yazdır / PDF
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
function ListingPage({ id }) {
  const { data, error } = useCatalog('listings/' + id)
  return data ? <Detail item={data} /> : <p>{error || 'İlan yükleniyor…'}</p>
}
export default function Catalog() {
  const id = location.pathname.split('/')[2]
  return (
    <>
      <header className="site-header">
        <Brand />
        <a className="inline link" href={id ? '/ilanlar' : '/'}>
          <ArrowLeft size={16} />
          {id ? 'Tüm ilanlar' : 'Ana sayfa'}
        </a>
      </header>
      <main className="section catalog">
        {id ? (
          <ListingPage id={id} />
        ) : (
          <>
            <span className="eyebrow dark">DEHİR EMLAK</span>
            <h1>
              Güncel <i>ilanlar.</i>
            </h1>
            <Gallery />
          </>
        )}
      </main>
      <footer>
        <Brand />
        <span>Yetki belgesi 4501297 · Kırkağaç / Manisa</span>
        <a href={'tel:' + phone}>0546 743 16 20</a>
      </footer>
    </>
  )
}
