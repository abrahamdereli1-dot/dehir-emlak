import React, { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api, categories, code, deals, matches, money, shortDate } from './portfolio'
import { Field, payload } from './Editor'

export default function Demands({ rows, demands, update, edit, selected }) {
  const [model, set] = useState(selected)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const field = (name, label, type = 'text', options, required = false) => (
    <Field
      model={model}
      set={set}
      name={name}
      label={label}
      type={type}
      options={options}
      required={required}
    />
  )
  async function save(remove) {
    setBusy(true)
    setError('')
    try {
      const result = await api(
        'admin/demands' + (model.id ? '/' + model.id : ''),
        remove ? 'DELETE' : model.id ? 'PUT' : 'POST',
        remove ? undefined : payload(model, ['min_area', 'budget', 'reminder']),
      )
      const rest = demands.filter((d) => d.id !== model.id)
      update(remove ? rest : [result, ...rest])
      set(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="stack">
      <div className="between">
        <h1>Talepler</h1>
        <button
          className="button primary"
          onClick={() => {
            set({ deal: 'Satılık' })
            setError('')
          }}
        >
          <Plus size={16} />
          Yeni talep
        </button>
      </div>
      {model && (
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault()
            save(false)
          }}
        >
          <h3>{model.id ? 'Talebi düzenle' : 'Müşteri bilgileri'}</h3>
          <div className="fields">
            {field('name', 'Ad soyad', 'text', null, true)}
            {field('phone', 'Telefon', 'tel', null, true)}
            {field('category', 'Tür', 'text', categories)}
            {field('deal', 'İşlem', 'text', deals, true)}
            {field('district', 'İlçe')}
            {field('min_area', 'En az m²', 'number')}
            {field('budget', 'Bütçe (TL)', 'number')}
            {field('reminder', 'Tekrar ara', 'date')}
            {field('notes', 'Notlar', 'textarea')}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button disabled={busy} className="button primary">
              Kaydet
            </button>
            <button type="button" onClick={() => set(null)}>
              Vazgeç
            </button>
            {model.id && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm('Müşteri talebi silinsin mi?')) save(true)
                }}
              >
                <Trash2 size={16} /> Sil
              </button>
            )}
          </div>
        </form>
      )}
      {!demands.length && !model && (
        <div className="empty">Bir müşteri talebi eklediğinizde uygun portföyler burada listelenir.</div>
      )}
      {demands.map((d) => (
        <section key={d.id} className="panel">
          <div className="between">
            <h3>{d.name}</h3>
            <button
              className="link"
              onClick={() => {
                set(d)
                window.scrollTo(0, 0)
              }}
            >
              Düzenle
            </button>
          </div>
          <a href={'tel:' + d.phone}>{d.phone}</a>
          <p>
            {[
              d.deal,
              d.category,
              d.district,
              d.min_area && d.min_area + ' m² ve üzeri',
              d.budget && money(d.budget),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p>{d.notes}</p>
          {d.reminder && <p>Tekrar ara · {shortDate(d.reminder)}</p>}
          <strong>Uygun portföyler · {matches(d, rows).length}</strong>
          {matches(d, rows).map((l) => (
            <button className="row" key={l.id} onClick={() => edit(l)}>
              {code(l.id)} · {l.title}
              <span className="tag">{l.status}</span>
            </button>
          ))}
        </section>
      ))}
    </div>
  )
}
