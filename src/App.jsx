import { useCallback, useEffect, useState } from 'react'
import { Atom, Braces, Cog, Cpu, Landmark, Palette, University } from 'lucide-react'
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, GraduationCap, LayoutGrid, LockKeyhole, MessageSquare, PenLine, Search, SlidersHorizontal, Sparkles, Star, Trophy, Users } from 'lucide-react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api, departmentLabels, departments, faculty, facultyById, formatDate, source } from './data.js'
import { searchFaculty } from './search.js'
import SearchBox from './SearchBox.jsx'
import { metrics, reviewAverage } from '../shared/ratings.js'
import { design } from './design.js'
import { NightPortrait, featuredIds } from './NightPortrait.jsx'
import Profile from './Profile.jsx'
import { NotFound, Portrait, ratingText, signal } from './ui.jsx'

const hud = design === 'hud'
const branchIcons = { cse: Braces, design: Palette, ece: Cpu, me: Cog, sciences: Atom, arts: Landmark }
const blankCommunity = { stats: {}, recent: [] }
const pageSize = 12
const orderByName = (a, b) => a.name.replace(/^Dr\.?\s+/i, '').localeCompare(b.name.replace(/^Dr\.?\s+/i, ''))

function Brand() {
  return <Link className="brand" to="/" aria-label="Profinder home">
    {!hud && <span className="brand-mark"><GraduationCap size={23} strokeWidth={2.1} /></span>}
    <span>Profinder<span className="brand-dot">.</span></span>
  </Link>
}

function Header({ readOnly }) {
  return <header className="site-header">
    <div className="container header-inner">
      <Brand />
      <nav className="primary-nav" aria-label="Main navigation">
        <NavLink to="/" end>All faculty</NavLink>
        <NavLink to="/leaderboard">Leaderboard</NavLink>
        <NavLink to="/my-reviews">My reviews</NavLink>
      </nav>
      {!readOnly && <Link className="button button-primary header-action" to="/?review=1#directory"><PenLine size={16} /> <span>Write review</span></Link>}
    </div>
  </header>
}

function Footer() {
  return <footer className="site-footer">
    <div className="container footer-inner">
      <div><Brand /><p>An independent student project for IIITDM Jabalpur.</p></div>
      <a href={source} target="_blank" rel="noreferrer">Official faculty directory <ArrowUpRight size={15} /></a>
    </div>
  </footer>
}

function ScrollToRoute() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])
  return null
}

function CampusCollage() {
  if (design === 'midnight') {
    return <div className="night-faculty">
      {featuredIds.map(id => {
        const person = facultyById.get(id)
        return person && <Link key={id} to={`/faculty/${id}`} aria-label={person.name+' '+person.code}>
          <NightPortrait person={person} />
          <b>{person.code}</b>
        </Link>
      })}
    </div>
  }
  return <div className="campus-collage">
    <span className="collage-orbit" />
    {['amrita-bhattacharjee', 'ayan-seal', 'dip-prakash-samajdar'].map((id, index) => {
      const person = facultyById.get(id)
      return person && <Link aria-label={person.name+' '+person.code} to={`/faculty/${id}`} key={id} className={`collage-photo collage-photo-${index + 1}`}><Portrait person={person} eager /><b>{person.code}</b></Link>
    })}
    <span className="collage-star"><Star size={30} fill="currentColor" strokeWidth={1.4} /></span>
    <span className="collage-message"><MessageSquare size={25} strokeWidth={2.2} /></span>
    <Sparkles className="collage-sparkles" size={34} strokeWidth={1.4} />
  </div>
}

function FacultyCard({ person, score, reviewMode, eager, directoryPath }) {
  const tags = person.departments
  return <Link className="faculty-card" to={`/faculty/${person.id}${reviewMode ? '?review=1' : ''}`} state={{ directoryPath }}>
    <div className="faculty-card-main">
      <Portrait person={person} eager={eager} />
      <div className="faculty-card-info">
        <div className="faculty-tags">{person.code && <b className="code">{person.code}</b>}{tags.map(id => <span className={`tag tag-${id}`} key={id}>{departmentLabels[id]}</span>)}</div>
        <h3>{person.name}</h3>
        <p>{person.title || person.department}</p>
      </div>
    </div>
    <div className="faculty-card-bottom">
      <span data-signal={signal(score?.average)} className={`rating-label ${score ? 'has-rating' : ''}`}><Star size={16} fill={score ? 'currentColor' : 'none'} /> {score ? <><b>{score.average.toFixed(1)}</b> <span>({score.count})</span></> : 'No ratings yet'}</span>
      <span className="text-link">{reviewMode ? 'Write review' : 'View profile'} <ArrowUpRight size={15} /></span>
    </div>
  </Link>
}

function DepartmentFilters({ value, onChange }) {
  return <div className="department-filters" role="group" aria-label="Filter by department">
    <button className={`filter ${value === 'all' ? 'selected' : ''}`} aria-pressed={value === 'all'} onClick={() => onChange('all')}><LayoutGrid size={15} /> All branches</button>
    {departments.map(({ id, name }) => {
      const Icon = branchIcons[id]
      return <button key={id} className={`filter ${value === id ? 'selected' : ''}`}
        aria-pressed={value === id} aria-label={name === departmentLabels[id] ? name : departmentLabels[id]+' · '+name}
        onClick={() => onChange(id)}>
        {hud && Icon && <Icon size={17} aria-hidden="true" />}
        {departmentLabels[id]}
      </button>
    })}
  </div>
}

function Explore({ community, issue }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const reviewMode = params.get('review') === '1'
  const query = params.get('q') ?? ''
  const department = departments.some(item => item.id === params.get('department')) ? params.get('department') : 'all'
  const sort = ['rating', 'reviews'].includes(params.get('sort')) ? params.get('sort') : 'name'
  const limit = Math.max(pageSize, Number(params.get('limit')) || pageSize)
  const directoryPath = `/${params.size ? `?${params}` : ''}#directory`
  const stats = community.stats
  const grouped = params.get('group') === 'branch'
  const matches = searchFaculty(query, department)
  const filtered = query.trim() && sort === 'name' ? matches : [...matches].sort((a, b) => {
    if (sort === 'rating') return (stats[b.id]?.average ?? 0) - (stats[a.id]?.average ?? 0) || (stats[b.id]?.count ?? 0) - (stats[a.id]?.count ?? 0) || orderByName(a, b)
    if (sort === 'reviews') return (stats[b.id]?.count ?? 0) - (stats[a.id]?.count ?? 0) || orderByName(a, b)
    return orderByName(a, b)
  })

  function updateFilters(changes) {
    // The URL can update before React renders the previous filter change.
    const next = new URLSearchParams(window.location.search)
    next.delete('limit')
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    navigate({ search: next.toString(), hash: window.location.hash }, { replace: true })
  }

  function grid(people) {
    return <div className="faculty-grid">
      {people.map((person, index) => <FacultyCard key={person.id} person={person} score={stats[person.id]} reviewMode={reviewMode} eager={!grouped && index < 6} directoryPath={directoryPath} />)}
    </div>
  }

  const counts = <div className="directory-stats">
    <span><Users size={17} /><b>{faculty.length}</b> faculty</span>
    <span><BookOpen size={17} /><b>{departments.length}</b> branches</span>
  </div>
  const branches = <DepartmentFilters value={department} onChange={value => updateFilters({ department: value === 'all' ? '' : value })} />

  return <main id="main" className="container explore-page">
    <section className="hero" aria-labelledby="page-title">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> IIITDM Jabalpur</p>
        <h1 id="page-title">Faculty<br /><em>search</em></h1>
        <p className="hero-description">Student reviews on classes, exams and grading.</p>
        <SearchBox query={query} change={q => updateFilters({ q })} results={matches} directoryPath={directoryPath} reviewMode={reviewMode} />
        <p className="hero-privacy"><LockKeyhole size={14} /> {community.readOnly ? 'Faculty directory preview · Reviews coming soon' : 'Anonymous · No login required'}</p>
      </div>
      <CampusCollage />
    </section>

    <section className="directory" id="directory" aria-labelledby="directory-title">
      <div className="directory-heading">
        <div>
          <h2 id="directory-title">Faculty roster</h2>
          <p>{reviewMode ? 'Choose a professor to review.' : 'Open a profile to see ratings and share your experience.'}</p>
        </div>
        {!hud && counts}
      </div>
      <div className="directory-tools">
        {hud ? <div className="hud-rail">
          <div className="rail-inner">
            <div className="rail-heading">
              <University size={26} aria-hidden="true" />
              {counts}
            </div>
            {branches}
          </div>
        </div> : branches}
        <div className="sorts"><button className={`filter ${grouped ? 'selected' : ''}`} aria-pressed={grouped} onClick={() => updateFilters({ group: grouped ? '' : 'branch', department: '' })}><BookOpen size={16}/> Group by branch</button>
        <label className="sort-control"><SlidersHorizontal size={16} /><span className="sr-only">Sort faculty</span><select value={sort} onChange={event => updateFilters({ sort: event.target.value === 'name' ? '' : event.target.value })}>
          <option value="name">{query.trim() ? 'Best match' : 'Name (A–Z)'}</option><option value="rating">Highest rated</option><option value="reviews">Most reviewed</option>
        </select><ChevronDown size={15} /></label></div>
      </div>
      <p className="results-text" role="status">{filtered.length} {filtered.length === 1 ? 'faculty member' : 'faculty members'}{query.trim() ? ` matching “${query.trim()}”` : ''}</p>
      {issue && <p className="inline-notice">Student ratings are temporarily unavailable.</p>}
      {filtered.length > 0 ? grouped ? departments.map(branch => {
        if (department !== 'all' && department !== branch.id) return null
        const people = filtered.filter(p => p.departments.includes(branch.id))
        return people.length > 0 && <section className="branch-group" key={branch.id}>
          <h3>{branch.name} <small>{people.length}</small></h3>{grid(people)}
        </section>
      }) : grid(filtered.slice(0, limit)) : <div className="empty-state"><Search size={28} /><h3>No faculty found</h3><p>Try another name or choose a different department.</p><button className="button button-outline" onClick={() => updateFilters({ q: '', department: '' })}>Reset filters</button></div>}
      {!grouped && filtered.length > limit && <div className="more-row"><button className="button button-outline" onClick={() => updateFilters({ limit: String(limit + pageSize) })}>Show more faculty <ArrowDown size={16} /></button></div>}
    </section>

    {community.recent.length > 0 && <section className="activity-section" aria-labelledby="activity-title">
      <h2 id="activity-title">Latest student reviews</h2>
      <div className="activity-grid">{community.recent.filter(review => facultyById.has(review.facultyId)).slice(0, 3).map(review => <ReviewPreview key={review.id} review={review} />)}</div>
    </section>}
  </main>
}

function ReviewPreview({ review }) {
  const person = facultyById.get(review.facultyId)
  const metric = !review.comment && metrics.find(m => review[m.id+'Note'])
  const average = reviewAverage(review)
  return <article className="review-preview">
    <div className="review-preview-top"><Link to={`/faculty/${person.id}${metric ? '?field='+metric.id : ''}`}>{person.name} <ArrowUpRight size={15} /></Link>{average != null && <span className="score-pill" data-signal={signal(average)}><Star size={14} fill="currentColor" /> {average.toFixed(1)}</span>}</div>
    <p>{metric ? <><b>{metric.label} · </b>{review[metric.id+'Note']}</> : review.comment || 'New rating submitted.'}</p>
    <small>{review.course ? `${review.course} · ` : ''}{formatDate(review.publishedAt)}</small>
  </article>
}

function Leaderboard() {
  const [snapshot, setSnapshot] = useState(null)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    let timer, request
    let delay = 5000
    function stop() {
      clearTimeout(timer)
      request?.abort()
      request = null
    }
    async function poll() {
      stop()
      if (document.hidden) return
      const controller = new AbortController()
      request = controller
      const timeout = setTimeout(() => controller.abort(), 10000)
      try {
        const result = await api('rankings', { signal: controller.signal })
        if (request !== controller) return
        setSnapshot(result)
        setOffline(false)
        delay = 5000
      } catch {
        if (request !== controller) return
        setOffline(true)
        delay = Math.min(delay * 2, 30000)
      } finally {
        clearTimeout(timeout)
        if (request === controller) timer = setTimeout(poll, delay)
      }
    }
    document.addEventListener('visibilitychange', poll)
    poll()
    return () => {
      document.removeEventListener('visibilitychange', poll)
      stop()
    }
  }, [])
  const stats = snapshot?.stats || {}
  const [department, setDepartment] = useState('all')
  const ranked = faculty.filter(person => stats[person.id] && (department === 'all' || person.departments.includes(department)))
    .sort((a, b) => stats[b.id].average - stats[a.id].average || stats[b.id].count - stats[a.id].count || orderByName(a, b))
  return <main id="main" className="container inner-page">
    <section className="page-intro">
      <span className="intro-icon"><Trophy size={26} /></span>
      <h1>Leaderboard</h1>
      <p>Ranked by average rating. Each student counts once per professor.</p>
      <p role="status" className="live-status" data-signal={offline ? 'low' : snapshot && !snapshot.readOnly ? 'live' : undefined}>
        {offline ? 'Updates paused · Retrying…' : !snapshot ? 'Connecting…' : snapshot.readOnly ? 'Preview' : 'Live · Refreshes every 5s'}
      </p>
    </section>
    <DepartmentFilters value={department} onChange={setDepartment} />
    {!snapshot ? null : ranked.length ? <ol className="leaderboard-list">{ranked.map((person, index) => {
      const score = stats[person.id]
      return <li key={person.id}><Link to={`/faculty/${person.id}`} className="leaderboard-row"><span className="rank-number">{index + 1}</span><Portrait person={person} /><span className="rank-person"><strong>{person.name}</strong><small>{person.department}</small></span><span className="rank-rating"><span className="score-pill" key={score.average} data-signal={signal(score.average)}><Star size={15} fill="currentColor" /> {score.average.toFixed(1)}</span><small>{ratingText(score.count)}</small></span><ArrowUpRight size={18} className="rank-arrow" /></Link></li>
    })}</ol> : <div className="empty-state"><Trophy size={30} /><h2>No rankings yet</h2><p>{snapshot.readOnly ? 'The leaderboard will open when student reviews are enabled.' : 'Faculty appear here after receiving their first star rating.'}</p>{!snapshot.readOnly && <Link to="/?review=1#directory" className="button button-primary">Write review <ArrowRight size={16} /></Link>}</div>}
  </main>
}

function MyReviews({ readOnly }) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let current = true
    api('my-reviews').then(reviews => { if (current) setState({ reviews }) }).catch(error => { if (current) setState({ error: error.message }) })
    return () => { current = false }
  }, [])
  return <main id="main" className="container inner-page">
    <section className="page-intro"><span className="intro-icon"><MessageSquare size={26} /></span><h1>My reviews</h1><p>View, edit or delete reviews you submitted from this browser.</p></section>
    {readOnly ? <div className="empty-state"><MessageSquare size={30} /><h2>Reviews are coming soon</h2><p>You can browse faculty profiles in the meantime.</p></div> : state.loading || state.error ? <p role="status" className="inline-notice">{state.error || 'Loading your reviews…'}</p> : state.reviews.length ? <div className="activity-grid">{state.reviews.filter(review => facultyById.has(review.facultyId)).map(review => <ReviewPreview key={review.id} review={review} />)}</div> : <div className="empty-state"><MessageSquare size={30} /><h2>No reviews yet</h2><p>Share what helped you learn and what could improve.</p><Link to="/?review=1#directory" className="button button-primary">Find a professor <ArrowRight size={16} /></Link></div>}
  </main>
}

export default function App() {
  const { pathname } = useLocation()
  const [community, setCommunity] = useState(blankCommunity)
  const [issue, setIssue] = useState('')
  const [notice, setNotice] = useState('')
  const refresh = useCallback(async (fresh = false) => {
    try {
      setCommunity(await api(fresh ? 'community?updated='+Date.now() : 'community'))
      setIssue('')
    } catch {
      setIssue('Student ratings are temporarily unavailable.')
    }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4300)
    return () => clearTimeout(timer)
  }, [notice])

  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    {!pathname.startsWith('/faculty/') && <Header readOnly={community.readOnly} />}
    <ScrollToRoute />
    <Routes>
      <Route path="/" element={<Explore community={community} issue={issue} />} />
      <Route path="/leaderboard" element={<Leaderboard />} />
      <Route path="/my-reviews" element={<MyReviews readOnly={community.readOnly} />} />
      <Route path="/faculty/:id" element={<Profile refreshCommunity={refresh} notify={setNotice} />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    <Footer />
    <div role="status" className={`toast ${notice ? 'visible' : ''}`}>{notice && <><Check size={17} />{notice}</>}</div>
  </div>
}
