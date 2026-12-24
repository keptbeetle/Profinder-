import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/kalam/latin-700.css'
import './styles.css'
import App from './App.jsx'

// Keep the comparison local to this tab, including on deep links and reloads.
function useCampusDesign() {
  const design = new URLSearchParams(location.search).get('design')
  try {
    if (design === 'campus') sessionStorage.setItem('profinder-design', design)
    if (design === 'classic') sessionStorage.removeItem('profinder-design')
    return sessionStorage.getItem('profinder-design') === 'campus'
  } catch {
    return design === 'campus'
  }
}

function renderApp() {
  createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
}

if (useCampusDesign()) {
  import('./campus.css').then(renderApp, renderApp)
} else {
  renderApp()
}
