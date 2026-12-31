import { useEffect, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import './portraits.css'

export function ratingText(count) {
  return `${count} ${count === 1 ? 'rating' : 'ratings'}`
}

export function signal(value) {
  if (!value) return undefined
  const displayed = Number(value.toFixed(1))
  return displayed >= 4 ? 'high' : displayed < 3 ? 'low' : 'mid'
}

export function Portrait({ person, className = '', eager = false }) {
  return <PortraitImage key={person.id + person.image} person={person} className={className} eager={eager} />
}

function PortraitImage({ person, className, eager }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!failed || attempt >= 2) return
    const timer = setTimeout(() => {
      setFailed(false)
      setAttempt(n => n + 1)
    }, attempt === 0 ? 500 : 1500)
    return () => clearTimeout(timer)
  }, [failed, attempt])
  const initials = person.name.replace(/^(Dr\.?|Prof\.?)\s+/i, '').split(/\s+/).slice(0, 2).map(word => word[0]).join('')
  const src = person.image && (attempt ? person.image + (person.image.includes('?') ? '&' : '?') + 'retry=' + attempt : person.image)
  return <span className={`portrait ${className}`} aria-hidden="true">
    {initials}
    {src && !failed && <img src={src} alt="" width="600" height="720"
      loading={eager ? 'eager' : 'lazy'} decoding="async" data-loaded={loaded}
      onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setFailed(true) }} />}
  </span>
}

export function NotFound() {
  return <main className="container inner-page" id="main"><div className="empty-state"><Search size={30} /><h1>Page not found</h1><Link className="button button-outline" to="/"><ArrowLeft size={16} /> Back to Explore</Link></div></main>
}
