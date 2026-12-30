import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, Check, Eye, Lock, Trash2, X } from 'lucide-react'
import { Detail } from './Catalog'
import { api, categories, code, deals, duplicate, photoUrl, shortDate, statuses, today } from './portfolio'

export function Field({
  model,
  set,
  name,
  label,
  type = 'text',
  options,
  required = false,
  wide = false,
  step,
  min = 0,
  placeholder,
}) {
  const props = {
    name,
    value: model[name] ?? '',
    required,
    placeholder,
    onChange: (e) => set({ ...model, [name]: e.target.value }),
  }
  return (
    <label className={wide ? 'wide' : ''}>
      {label}
      {required ? ' *' : ''}
      {options ? (
        <select {...props}>
          {!required && <option value="">Tümü</option>}
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea rows="3" {...props} />
      ) : (
        <input {...props} type={type} step={step} min={type === 'number' ? min : undefined} />
      )}
    </label>
  )
}
export function payload(item, keys) {
  const data = { ...item }
  for (const k of keys) if (data[k] === '') data[k] = null
  return data
}
const initial = {
  title: '',
  category: 'Konut',
  deal: 'Satılık',
  status: 'Gizli',
  city: 'Manisa',
  district: 'Kırkağaç',
  features: {},
}

function Media({ photos, setPhotos }) {
  const [error, setError] = useState('')
  const urls = useRef([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])
  function add(e) {
    const files = Array.from(e.target.files)
    e.target.value = ''
    if (photos.length + files.length > 20 || files.some((f) => f.size > 12 * 1024 ** 2)) {
      setError('En fazla 20 fotoğraf seçin. Dosya başına sınır 12 MB.')
      return
    }
    setError('')
    setPhotos([
      ...photos,
      ...files.map((file) => {
        const src = URL.createObjectURL(file)
        urls.current.push(src)
        return { file, src }
      }),
    ])
  }
  function move(i, j) {
    const next = [...photos]
    const [p] = next.splice(i, 1)
    next.splice(j, 0, p)
    setPhotos(next)
  }
  return (
    <section className="panel">
      <div className="between">
        <h3>Fotoğraflar</h3>
        <label className="button secondary upload">
          <Camera size={17} />
          Fotoğraf ekle
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={add} />
        </label>
      </div>
      <p className="hint">İlk fotoğraf kapaktır. En fazla 20 adet JPG, PNG veya WebP yükleyin.</p>
      {error && <p role="alert">{error}</p>}
      <div className="media-grid">
        {photos.map((p, i) => (
          <div key={p.src}>
            <img src={p.src} alt={'Fotoğraf ' + (i + 1)} />
            <div className="between">
              <button title="Sola taşı" type="button" disabled={!i} onClick={() => move(i, i - 1)}>
                <ArrowLeft size={15} />
              </button>
              <button title="Kapak yap" type="button" disabled={!i} onClick={() => move(i, 0)}>
                {i ? 'Kapak yap' : 'Kapak'}
              </button>
              <button
                title="Sağa taşı"
                type="button"
                disabled={i === photos.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowRight size={15} />
              </button>
              <button title="Kaldır" type="button" onClick={() => setPhotos(photos.filter((x) => x !== p))}>
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Preview({ item, photos, close, save, busy, error }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} className="preview" onCancel={close}>
      <div className="between">
        <strong>Ziyaretçi ön izlemesi</strong>
        <button type="button" onClick={close} aria-label="Kapat">
          <X />
        </button>
      </div>
      <Detail item={{ ...item, photos: photos.map((p) => p.src) }} preview />
      {item.status === 'Yayında' && (
        <>
          <p className="hint">
            Açıklamayı ve görselleri özel bilgiler açısından kontrol edin. Yayın yetkisini ve gerekli
            doğrulamaları ayrıca teyit edin. Bu işlem EİDS doğrulaması yapmaz.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button className="button primary" disabled={busy} type="button" onClick={() => save(true)}>
              Kontrol ettim, yayımla
            </button>
            <button type="button" className="button secondary" onClick={close}>
              Düzenlemeye dön
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}

export default function Editor({ selected, rows, features, back, done }) {
  const [item, set] = useState(selected || initial)
  const [photos, setPhotos] = useState(() =>
    (selected?.photos || []).map((id) => ({ id, src: photoUrl(id) })),
  )
  const [preview, show] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dupe = duplicate(item, rows)
  const publish = item.status === 'Yayında'
  const field = (name, label, type, props = {}) => (
    <Field model={item} set={set} name={name} label={label} type={type} {...props} />
  )
  async function save(confirm = false) {
    if (busy) return
    setBusy(true)
    setError('')
    const data = payload(item, [
      'area',
      'price',
      'floor_price',
      'commission',
      'latitude',
      'longitude',
      'reminder',
      'expires',
    ])
    delete data.photos
    delete data.events
    data.publish = confirm
    const form = new FormData()
    let count = 0
    data.order = photos.map((p) => {
      if (p.id) return p.id
      form.append('photos', p.file)
      return 'new-' + count++
    })
    form.append('payload', JSON.stringify(data))
    try {
      const result = await api(
        'admin/listings' + (item.id ? '/' + item.id : ''),
        item.id ? 'PUT' : 'POST',
        form,
      )
      done(result)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  function submit(e) {
    e.preventDefault()
    if (publish) show(true)
    else save()
  }
  return (
    <form className="editor" onSubmit={submit}>
      <div className="between">
        <button className="link inline" type="button" disabled={busy} onClick={back}>
          <ArrowLeft size={17} />
          Portföye dön
        </button>
        <span className="tag">{item.id ? code(item.id) : 'Yeni kayıt'}</span>
      </div>
      <h1>{item.id ? 'İlanı düzenle' : 'Yeni ilan'}</h1>
      <div className="edit-columns">
        <div className="stack">
          <section className="panel">
            <h3>İlan bilgileri</h3>
            <div className="fields">
              {field('title', 'Başlık', 'text', {
                required: true,
                wide: true,
                placeholder: 'Örn. Bakır’da sulamalı zeytinlik',
              })}
              <Field
                model={item}
                set={(next) => set({ ...next, features: {} })}
                name="category"
                label="Tür"
                options={categories}
                required
              />
              {field('deal', 'İşlem', 'text', { options: deals, required: true })}
              {field('price', 'Fiyat (TL)', 'number', { required: publish, min: 1 })}
              {field('area', 'Alan (m²)', 'number', { required: publish, min: 0.01, step: 0.01 })}
              {field('city', 'İl', 'text', { required: true })}
              {field('district', 'İlçe', 'text', { required: true })}
              {field('neighborhood', 'Mahalle', 'text', { required: publish, wide: true })}
              {field('description', 'İlan açıklaması', 'textarea', { wide: true, required: publish })}
            </div>
          </section>
          <section className="panel">
            <h3>{item.category} özellikleri</h3>
            <div className="fields">
              {field('deed', 'Tapu durumu')}
              {field('zoning', 'İmar durumu')}
              {features[item.category].map((key) => (
                <Field
                  key={key}
                  model={item.features}
                  set={(features) => set({ ...item, features })}
                  name={key}
                  label={key}
                />
              ))}
            </div>
          </section>
          <Media photos={photos} setPhotos={setPhotos} />
          <section className="panel private">
            <h3 className="inline">
              <Lock size={17} />
              Ofis bilgileri
            </h3>
            <p className="hint">Yalnızca yöneticiler görebilir. Bu bölüm yayımlanmaz.</p>
            <div className="fields">
              {field('owner', 'Mülk sahibi')}
              {field('phone', 'Telefon', 'tel')}
              {field('block', 'Ada')}
              {field('parcel', 'Parsel')}
              {dupe && (
                <p className="wide notice">
                  Aynı ada ve parselde bir kayıt var · {code(dupe.id)} / {dupe.title}
                </p>
              )}
              {field('address', 'Açık adres', 'textarea', { wide: true })}
              {field('latitude', 'Enlem', 'number', { min: -90, step: 'any' })}
              {field('longitude', 'Boylam', 'number', { min: -180, step: 'any' })}
              {field('floor_price', 'Pazarlık alt sınırı (TL)', 'number')}
              {field('commission', 'Komisyon (TL)', 'number')}
              {field('notes', 'Özel notlar', 'textarea', { wide: true })}
              {field('contact', 'Yeni görüşme kaydı', 'textarea', { wide: true })}
              {field('reminder', 'Tekrar ara', 'date')}
            </div>
          </section>
        </div>
        <aside className="stack">
          <section className="panel stack">
            <h3>Yayın ve gizlilik</h3>
            {field('status', 'Durum', 'text', { options: statuses, required: true })}
            <p className="hint">
              {publish
                ? 'Kaydetmeden önce ziyaretçi görünümünü onaylayın.'
                : 'Bu kayıt yalnızca yöneticiye görünür.'}
            </p>
            {field('expires', 'Yetki bitiş tarihi', 'date', { required: publish })}
            {publish && item.expires < today() && <p role="alert">Geçerli bir yetki tarihi girin.</p>}
            {publish && (
              <label className="inline">
                <input
                  type="checkbox"
                  checked={!!item.featured}
                  onChange={(e) => set({ ...item, featured: e.target.checked })}
                />
                Ana sayfada öne çıkar
              </label>
            )}
          </section>
          {!!item.events?.length && (
            <section className="panel">
              <h3>Geçmiş</h3>
              {item.events.map((e, i) => (
                <div key={i} className="event">
                  <small>{shortDate(e.created)}</small>
                  {e.text}
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
      <div className="savebar">
        {error && <span role="alert">{error}</span>}
        <span className="inline">
          {!publish && <Lock size={15} />}
          {item.status}
        </span>
        <button
          type="button"
          className="button secondary"
          onClick={(e) => {
            if (!publish || e.currentTarget.form.reportValidity()) show(true)
          }}
        >
          <Eye size={16} />
          Ön izle
        </button>
        <button className="button primary" disabled={busy}>
          <Check size={16} />
          {busy ? 'Kaydediliyor…' : publish ? 'Yayını kontrol et' : 'Kaydet'}
        </button>
      </div>
      {preview && (
        <Preview
          item={item}
          photos={photos}
          error={error}
          busy={busy}
          close={() => show(false)}
          save={save}
        />
      )}
    </form>
  )
}
