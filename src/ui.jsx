import { useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { Link } from 'react-router-dom'

export function ratingText(count) {
  return `${count} ${count === 1 ? 'rating' : 'ratings'}`
}

export function signal(value) {
  if (!value) return undefined
  const displayed = Number(value.toFixed(1))
  return displayed >= 4 ? 'high' : displayed < 3 ? 'low' : 'mid'
}

export function Portrait({ person, className = '', eager = false }) {
  const [failed, setFailed] = useState(false)
  const initials = person.name.replace(/^(Dr\.?|Prof\.?)\s+/i, '').split(/\s+/).slice(0, 2).map(word => word[0]).join('')
  return <span className={`portrait ${className}`} aria-hidden="true">
    {person.image && !failed
      ? <img src={person.image} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />
      : initials}
  </span>
}

export function NotFound() {
  return <main className="container inner-page" id="main"><div className="empty-state"><Search size={30} /><h1>Page not found</h1><Link className="button button-outline" to="/"><ArrowLeft size={16} /> Back to Explore</Link></div></main>
}
