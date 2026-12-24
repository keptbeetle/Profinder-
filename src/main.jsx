import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/kalam/latin-700.css'
import './styles.css'
import { design } from './design.js'
import App from './App.jsx'

async function start() {
  try {
    if (design === 'campus') await import('./campus.css')
    if (design === 'midnight') await import('./midnight.css')
  } catch {
    console.warn('Design preview unavailable. Showing the default styles.')
  }

  createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
}

start()
