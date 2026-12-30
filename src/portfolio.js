export const phone = '05467431620'
export const whatsapp = (
  text = 'Merhaba Dehir Emlak, gayrimenkul yatırımı hakkında bilgi almak istiyorum.',
) => 'https://wa.me/90' + phone.slice(1) + '?text=' + encodeURIComponent(text)
export const categories = ['Konut', 'Zeytinlik', 'Tarla', 'Arsa', 'İş Yeri']
export const statuses = ['Gizli', 'Taslak', 'Yayında', 'Kapora alındı', 'Satıldı', 'Kiralandı', 'Arşiv']
export const deals = ['Satılık', 'Kiralık']
export const code = (id) => 'DEH-' + String(id).padStart(6, '0')
export const photoUrl = (id) => '/api/photos/' + id
export const money = (n) =>
  n == null || n === '' ? 'Fiyat için arayın' : Number(n).toLocaleString('tr-TR') + ' TL'
export const area = (n) => Number(n).toLocaleString('tr-TR') + ' m²'
export const locationOf = (l) => [l.neighborhood, l.district, l.city].filter(Boolean).join(' · ')
export const shortDate = (value) =>
  new Date(value).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })
export const today = (delta = 0) =>
  new Date(Date.now() + 86400000 * delta).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
const normalize = (value) =>
  String(value ?? '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('ı', 'i')
    .trim()

export function filterListings(rows, filter) {
  return rows.filter((l) => {
    const search = [
      code(l.id),
      l.title,
      l.owner,
      l.phone,
      l.block,
      l.parcel,
      l.block && l.parcel ? l.block + '/' + l.parcel : '',
      locationOf(l),
    ]
      .map(normalize)
      .join(' ')
    return (
      normalize(filter.q)
        .split(/\s+/)
        .every((word) => search.includes(word)) &&
      ['category', 'status', 'deal'].every((k) => !filter[k] || filter[k] === l[k]) &&
      (!filter.min || Number(l.price) >= Number(filter.min)) &&
      (!filter.max || (l.price != null && Number(l.price) <= Number(filter.max))) &&
      (!filter.area || Number(l.area) >= Number(filter.area))
    )
  })
}
export function matches(d, rows) {
  return rows.filter(
    (l) =>
      ['Gizli', 'Yayında'].includes(l.status) &&
      l.deal === d.deal &&
      (!d.category || l.category === d.category) &&
      (!d.budget || (l.price != null && l.price <= d.budget)) &&
      (!d.min_area || Number(l.area) >= d.min_area) &&
      (!d.district || normalize(d.district) === normalize(l.district)),
  )
}
export function duplicate(item, rows) {
  if (!item.block || !item.parcel || !item.neighborhood) return
  return rows.find(
    (l) =>
      l.id !== item.id &&
      ['city', 'district', 'neighborhood', 'block', 'parcel'].every(
        (k) => normalize(l[k]) === normalize(item[k]),
      ),
  )
}

let csrf = ''
export async function api(url, method = 'GET', data) {
  const form = data instanceof FormData
  const response = await fetch('/api/' + url, {
    method,
    cache: 'no-store',
    headers: {
      ...(method === 'GET' ? {} : { 'X-CSRFToken': csrf }),
      ...(form ? {} : { 'Content-Type': 'application/json' }),
    },
    body: form ? data : JSON.stringify(data),
  }).catch(() => {
    throw new Error('Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.')
  })
  const result = await response.json().catch(() => null)
  if (response.status === 403 && url !== 'session') window.dispatchEvent(new Event('expired'))
  if (!response.ok) {
    const error = result?.detail || (result ? Object.values(result).flat().join(' ') : '')
    throw new Error(
      response.status === 404
        ? 'İlan bulunamadı.'
        : error || 'İşlem tamamlanamadı. Bağlantınızı kontrol edin.',
    )
  }
  if (result === null && response.status !== 204) throw new Error('Sunucu beklenmeyen bir yanıt verdi.')
  if (result?.csrf) csrf = result.csrf
  return result
}
