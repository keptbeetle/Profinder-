import { useState } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { departmentLabels } from './data.js'
import { Portrait } from './ui.jsx'

export default function SearchBox({ query, change, results, directoryPath, reviewMode }) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const navigate = useNavigate()
  const options = results.slice(0, 5)
  const visible = open && !!query.trim()
  const choose = person => navigate('/faculty/' + person.id + (reviewMode ? '?review=1' : ''), { state: { directoryPath } })
  function type(text) {
    setOpen(true)
    setCursor(-1)
    change(text)
  }
  function move(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      setCursor(-1)
    }
    if (options.length && ['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault()
      setOpen(true)
      const next = event.key === 'ArrowDown' ? (cursor+1)%options.length : (cursor<=0 ? options.length-1 : cursor-1)
      setCursor(next)
      document.getElementById('suggestion-'+next)?.scrollIntoView({ block: 'nearest' })
    }
  }
  function submit(event) {
    event.preventDefault()
    if (visible && options[cursor]) return choose(options[cursor])
    setOpen(false)
    document.getElementById('faculty-search').blur()
    document.getElementById('directory').scrollIntoView()
  }
  return <form className="search-bar" role="search" onSubmit={submit} onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setCursor(-1) }
  }}>
    <Search size={21} aria-hidden="true" />
    <input id="faculty-search" aria-label="Search by professor name, code or branch" role="combobox" aria-expanded={visible}
      aria-controls="suggestions" aria-autocomplete="list" aria-activedescendant={visible && options[cursor] ? 'suggestion-'+cursor : undefined}
      autoComplete="off" maxLength={100} placeholder="Naam, code ya branch…" value={query}
      onChange={e => type(e.target.value)} onFocus={() => setOpen(true)} onKeyDown={move} />
    {query && <button type="button" className="icon-button search-clear" aria-label="Clear search" onClick={() => { type(''); document.getElementById('faculty-search').focus() }}><X size={17} /></button>}
    <button type="submit" className="button button-primary search-submit" aria-label="Dhoondo · Show search results"><span>Dhoondo</span><ArrowRight size={17} /></button>
    <div id="suggestions" className="suggestions" hidden={!visible} role="listbox" aria-label="Matching professors">
      {options.map((person,i) => <div key={person.id} role="option" id={'suggestion-'+i} aria-selected={cursor===i}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(person)}>
        <Portrait person={person}/><strong>{person.name}</strong><small>{departmentLabels[person.departments[0]]}</small><b>{person.code}</b>
      </div>)}
      {!options.length && <div role="option" aria-disabled="true" aria-selected="false">Koi match nahi mila. Branch filter check karo.</div>}
    </div>
  </form>
}
