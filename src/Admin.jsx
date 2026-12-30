import React, { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Bell,
  Building2,
  ChartNoAxesCombined,
  ChevronRight,
  LayoutDashboard,
  Lock,
  LogOut,
  Map,
  Plus,
  Users,
  KeyRound,
} from 'lucide-react'
import { api, area, code, filterListings, locationOf, money, photoUrl, shortDate, today } from './portfolio'
import { Brand, Filters } from './Catalog'
import Editor from './Editor'
import Demands from './Demands'
const OfficeMap = React.lazy(() => import('./OfficeMap'))

function Login({ loggedIn, configured }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('session', 'POST', Object.fromEntries(new FormData(e.target)))
      loggedIn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="login">
      <form className="panel stack" onSubmit={submit}>
        <Brand />
        <div>
          <span className="eyebrow dark">
            <Lock size={15} /> YÖNETİCİ PANELİ
          </span>
          <h1>Ofise giriş</h1>
        </div>
        {!configured && (
          <p role="status" className="notice">
            Proje veritabanı henüz bağlı değil. Yönetici girişi bağlantı kurulunca açılacak.
          </p>
        )}
        <label>
          Kullanıcı adı
          <input disabled={!configured} required autoComplete="username" name="username" />
        </label>
        <label>
          Parola
          <input
            disabled={!configured}
            required
            autoComplete="current-password"
            name="password"
            type="password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="button primary" disabled={busy || !configured}>
          Giriş yap <ArrowUpRight size={17} />
        </button>
        <a href="/" className="link">
          Ana sayfaya dön
        </a>
      </form>
    </div>
  )
}

function Rows({ rows, edit }) {
  if (!rows.length) return <div className="empty">Kayıt bulunamadı.</div>
  return (
    <div className="rows">
      {rows.map((l) => (
        <button className="row property" key={l.id} onClick={() => edit(l)}>
          {l.photos.length ? (
            <img loading="lazy" alt="" src={photoUrl(l.photos[0])} />
          ) : (
            <span className="fallback">
              <Building2 size={19} />
            </span>
          )}
          <span>
            <small>
              {code(l.id)} · {l.category}
              {l.area ? ' · ' + area(l.area) : ''}
            </small>
            <b>{l.title}</b>
            <small>{locationOf(l)}</small>
          </span>
          <strong>{money(l.price)}</strong>
          <span className={'tag ' + (l.status === 'Yayında' ? 'live' : '')}>
            {l.status === 'Gizli' && <Lock size={12} />}
            {l.status}
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  )
}
function Stats({ rows, go }) {
  const current = rows.filter((l) => ['Yayında', 'Gizli', 'Kapora alındı'].includes(l.status))
  return (
    <div className="stats">
      {['Toplam kayıt', 'Yayında', 'Gizli', 'Satıldı', 'Kiralandı'].map((s, i) => (
        <button key={s} onClick={() => go('Portföy', i ? s : '')}>
          {s}
          <strong>{i ? rows.filter((l) => l.status === s).length : rows.length}</strong>
        </button>
      ))}
      <div>
        Aktif satılık değeri
        <strong>
          {money(current.filter((l) => l.deal === 'Satılık').reduce((sum, l) => sum + (l.price || 0), 0))}
        </strong>
      </div>
    </div>
  )
}
function Dashboard({ rows, demands, edit, go, openDemand }) {
  const due = [
    ...rows
      .filter((l) => l.reminder && l.reminder <= today())
      .map((l) => ({ text: l.owner || l.title, date: l.reminder, open: () => edit(l) })),
    ...demands
      .filter((d) => d.reminder && d.reminder <= today())
      .map((d) => ({ text: d.name, date: d.reminder, open: () => openDemand(d) })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const stale = rows.filter(
    (l) =>
      ['Yayında', 'Gizli', 'Kapora alındı'].includes(l.status) &&
      (l.updated.slice(0, 10) <= today(-60) || (l.expires && l.expires <= today(7))),
  )
  return (
    <div className="stack">
      <Stats rows={rows} go={go} />
      <div className="two">
        <section className="panel">
          <h3 className="inline">
            <Bell size={18} />
            Bugünkü ve geciken aramalar
          </h3>
          {due.length ? (
            due.map((d, i) => (
              <button className="row" key={i} onClick={d.open}>
                {d.text}
                <small>{shortDate(d.date)}</small>
              </button>
            ))
          ) : (
            <p className="hint">Bekleyen arama yok.</p>
          )}
        </section>
        <section className="panel">
          <h3>Kontrol edilecek kayıtlar</h3>
          {stale.length ? (
            stale.map((l) => (
              <button className="row" key={l.id} onClick={() => edit(l)}>
                {l.title}
                <small>
                  {l.expires && l.expires <= today(7) ? 'Yetki · ' + shortDate(l.expires) : '60 gün geçti'}
                </small>
              </button>
            ))
          ) : (
            <p className="hint">Süresi yaklaşan veya güncellenmesi gereken kayıt yok.</p>
          )}
        </section>
      </div>
      <section className="panel">
        <div className="between">
          <h3>Son eklenenler</h3>
          <button className="link" onClick={() => go('Portföy')}>
            Tümünü gör
          </button>
        </div>
        <Rows rows={[...rows].sort((a, b) => b.created.localeCompare(a.created)).slice(0, 5)} edit={edit} />
      </section>
    </div>
  )
}
function Report({ rows, edit }) {
  const closed = rows.filter((l) => ['Satıldı', 'Kiralandı'].includes(l.status))
  const sum = (list, key) => money(list.reduce((s, l) => s + (l[key] || 0), 0))
  return (
    <div className="stack">
      <h1>İşlem raporu</h1>
      <div className="stats report">
        <div>
          Satış hacmi
          <strong>
            {sum(
              closed.filter((l) => l.status === 'Satıldı'),
              'price',
            )}
          </strong>
        </div>
        <div>
          Kira tutarı
          <strong>
            {sum(
              closed.filter((l) => l.status === 'Kiralandı'),
              'price',
            )}
          </strong>
        </div>
        <div>
          Toplam komisyon<strong>{sum(closed, 'commission')}</strong>
        </div>
      </div>
      <section className="panel">
        <h3>Tamamlanan işlemler</h3>
        <p className="hint">Kaydedilmiş fiyat ve komisyonların toplamı. Tahsilat bilgisi içermez.</p>
        {closed.map((l) => (
          <button className="row" key={l.id} onClick={() => edit(l)}>
            {l.title}
            <span>
              {l.status} · Komisyon {money(l.commission || 0)}
            </span>
          </button>
        ))}
      </section>
    </div>
  )
}

function Account() {
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  async function change(e) {
    e.preventDefault()
    const form = e.currentTarget
    setBusy(true)
    setError('')
    setOk(false)
    try {
      await api('admin/password', 'POST', Object.fromEntries(new FormData(form)))
      form.reset()
      setOk(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="panel stack" onSubmit={change}>
      <h3>Parolayı değiştir</h3>
      <label>
        Mevcut parola
        <input type="password" required name="old_password" autoComplete="current-password" />
      </label>
      <label>
        Yeni parola (en az 12 karakter)
        <input type="password" required minLength={12} name="new_password1" autoComplete="new-password" />
      </label>
      <label>
        Yeni parolayı tekrar girin
        <input type="password" required minLength={12} name="new_password2" autoComplete="new-password" />
      </label>
      {error && <p role="alert">{error}</p>}
      {ok && (
        <p className="notice" role="status">
          Parolanız değiştirildi.
        </p>
      )}
      <button className="button primary" disabled={busy}>
        Parolayı değiştir
      </button>
    </form>
  )
}
const pages = {
  Özet: LayoutDashboard,
  Portföy: Building2,
  Talepler: Users,
  Harita: Map,
  Rapor: ChartNoAxesCombined,
  Hesap: KeyRound,
}
function Office({ logout }) {
  const [state, set] = useState(null)
  const [demands, update] = useState([])
  const [selected, select] = useState(null)
  const [tab, setTab] = useState('Özet')
  const [filters, filter] = useState({})
  const [notice, notify] = useState('')
  const [error, setError] = useState('')
  const [demand, pick] = useState(null)
  const rows = state?.listings || []
  async function load() {
    try {
      const [data, customers] = await Promise.all([api('admin/listings'), api('admin/demands')])
      set(data)
      update(customers)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }
  useEffect(() => {
    load()
  }, [])
  function go(name, status = '') {
    setTab(name)
    filter({ status })
    select(null)
    pick(null)
    notify('')
    window.scrollTo(0, 0)
  }
  function edit(l) {
    select(l || {})
    notify('')
    window.scrollTo(0, 0)
  }
  function done(item) {
    set({ ...state, listings: [item, ...rows.filter((l) => l.id !== item.id)] })
    go('Portföy')
    notify(code(item.id) + ' kaydedildi · ' + item.status)
  }
  return (
    <div className="office">
      <header>
        <Brand />
        <div className="actions">
          <a className="link inline" target="_blank" rel="noreferrer" href="/">
            Siteyi gör <ArrowUpRight size={15} />
          </a>
          <button className="link inline" onClick={logout}>
            <LogOut size={16} />
            Çıkış
          </button>
        </div>
      </header>
      <div className="shell">
        <nav aria-label="Yönetim">
          {Object.entries(pages).map(([name, Icon]) => (
            <button key={name} className={tab === name && !selected ? 'active' : ''} onClick={() => go(name)}>
              <Icon size={17} />
              {name}
            </button>
          ))}
        </nav>
        <main>
          {error && (
            <p role="alert">
              {error} <button onClick={load}>Tekrar dene</button>
            </p>
          )}
          {!state ? (
            !error && 'Yükleniyor…'
          ) : selected ? (
            <Editor
              selected={selected.id ? selected : null}
              rows={rows}
              features={state.features}
              back={() => select(null)}
              done={done}
            />
          ) : (
            <>
              {['Özet', 'Portföy'].includes(tab) && (
                <div className="between">
                  <h1>{tab === 'Özet' ? 'Ofis özeti' : 'Portföy'}</h1>
                  <button className="button primary" onClick={() => edit()}>
                    <Plus size={17} />
                    Yeni ilan
                  </button>
                </div>
              )}
              {notice && (
                <p role="status" className="notice">
                  {notice}
                </p>
              )}
              {tab === 'Özet' && (
                <Dashboard
                  rows={rows}
                  demands={demands}
                  edit={edit}
                  go={go}
                  openDemand={(d) => {
                    go('Talepler')
                    pick(d)
                  }}
                />
              )}
              {tab === 'Portföy' && (
                <>
                  <Filters admin value={filters} set={filter} />
                  <section className="panel">
                    <Rows rows={filterListings(rows, filters)} edit={edit} />
                  </section>
                </>
              )}
              {tab === 'Talepler' && (
                <Demands rows={rows} demands={demands} update={update} edit={edit} selected={demand} />
              )}
              {tab === 'Harita' && (
                <React.Suspense fallback="Harita yükleniyor…">
                  <OfficeMap rows={rows} edit={edit} />
                </React.Suspense>
              )}
              {tab === 'Hesap' && <Account />}
              {tab === 'Rapor' && <Report rows={rows} edit={edit} />}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
export default function Admin() {
  const [authenticated, auth] = useState(null)
  const [configured, configure] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const expired = () => {
      auth(false)
      api('session').catch(() => setError('Oturum yenilenemedi.'))
    }
    const onStorage = (e) => {
      if (e.key === 'office-logout') expired()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('expired', expired)
    api('session')
      .then((data) => {
        configure(data.configured !== false)
        auth(data.admin)
      })
      .catch(() => setError('Sunucuya ulaşılamadı.'))
    return () => {
      window.removeEventListener('expired', expired)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  async function logout() {
    try {
      await api('session', 'DELETE')
      auth(false)
      localStorage.setItem('office-logout', String(Date.now()))
    } catch {
      setError('Çıkış tamamlanamadı. Yeniden deneyin.')
    }
  }
  if (error)
    return (
      <div className="empty">
        {error} <button onClick={() => location.reload()}>Yenile</button>
      </div>
    )
  if (authenticated === null)
    return (
      <div className="empty" role="status">
        Oturum kontrol ediliyor…
      </div>
    )
  return authenticated ? (
    <Office logout={logout} />
  ) : (
    <Login configured={configured} loggedIn={() => auth(true)} />
  )
}
