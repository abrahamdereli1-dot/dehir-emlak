import { describe, it, expect } from 'vitest'
import { filterListings, matches, duplicate, code } from './portfolio'
const l = {
  id: 2,
  category: 'Zeytinlik',
  deal: 'Satılık',
  district: 'Kırkağaç',
  neighborhood: 'Bakır',
  area: '3200.00',
  status: 'Gizli',
  block: '178',
  parcel: '41',
  price: 4000000,
}
describe('Ofis portföyü', () => {
  it('Türkçe karakter, ada/parsel ve ilan numarası ile arar', () => {
    for (const q of ['KIRKAGAC bakir', '178/41', code(2)]) expect(filterListings([l], { q })).toEqual([l])
    expect(filterListings([l], { area: '3250' })).toEqual([])
    expect(filterListings([l], { max: '3999999' })).toEqual([])
  })
  it('aynı mahalle, ada ve parseli karşılaştırır', () => {
    expect(duplicate({ ...l, id: 5 }, [l])).toBe(l)
    expect(duplicate(l, [l])).toBeUndefined()
    expect(duplicate({ ...l, id: 3, neighborhood: 'Farklı' }, [l])).toBeUndefined()
  })
  it('yalnız açık ve gizli aktif kayıtları müşteriyle eşleştirir', () => {
    const d = { category: l.category, deal: 'Satılık', budget: 4000000, min_area: 3000, district: 'Kirkagac' }
    const rows = [
      l,
      { ...l, status: 'Satıldı' },
      { ...l, status: 'Arşiv' },
      { ...l, price: null },
      { ...l, price: 4000001 },
      { ...l, area: 2000 },
    ]
    expect(matches(d, rows)).toEqual([l])
  })
})
