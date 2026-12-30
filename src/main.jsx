import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

import Catalog from './Catalog'
import './portfolio.css'
const admin = /^\/admin\/?$/.test(location.pathname)
const Page = admin
  ? React.lazy(() => import('./Admin'))
  : location.pathname.startsWith('/ilan')
    ? Catalog
    : App
if (admin) document.title = 'Ofis · Dehir Emlak'
if (!admin && Page === Catalog) document.title = 'İlanlar · Dehir Emlak'
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
createRoot(document.getElementById('root')).render(
  <React.Suspense fallback="Yükleniyor…">
    <Page />
  </React.Suspense>,
)
