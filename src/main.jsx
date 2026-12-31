import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { design } from './design.js'
import App from './App.jsx'

async function start() {
  if (design === 'hud') {
    await import('./hud.css')
  } else {
    document.querySelector('meta[name="theme-color"]').content = '#f7f6f2'
    await import('./styles.css')
    if (design === 'campus') await import('./campus.css')
    if (design === 'midnight') await import('./midnight.css')
  }

  createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
}

start()
