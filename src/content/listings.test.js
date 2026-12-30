import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
it('keeps expired offers and their photos out of the public site', () => {
  for (const path of ['src/App.jsx', 'src/styles.css']) {
    expect(readFileSync(path, 'utf8').includes('satariz.com')).toBe(false)
  }
})
it('provides a local site icon', () => {
  expect(readFileSync('index.html', 'utf8')).toContain('rel="icon"')
})
