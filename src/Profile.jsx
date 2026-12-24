import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronDown, MessageCircle, Share2, Star, Trash2 } from 'lucide-react'
import { api, facultyById, formatDate, departmentLabels } from './data.js'
import { design } from './design.js'
import { NightPortrait } from './NightPortrait.jsx'
import { metrics } from '../shared/ratings.js'
import { NotFound, Portrait } from './ui.jsx'

const levels = [1,2,3,4,5]
function Stars({ value }) {
  return <span className="stars" aria-hidden="true">{levels.map(n => <span key={n}>
    <Star size={17}/><span style={{width: Math.max(0,Math.min(1,(value || 0)-n+1))*100+'%'}}><Star size={17} fill="currentColor"/></span>
  </span>)}</span>
}

function Picker({ metric, value, onChange, compact }) {
  const [hover, setHover] = useState(0)
  return <div className={compact ? 'compact-picker' : 'picker'}>
    {compact && <span>{metric.label}</span>}
    <div role="group" aria-label={metric.label} onMouseLeave={() => setHover(0)}>
      {levels.map(n => <button type="button" aria-label={n + ' out of 5'} key={n} aria-pressed={value === n}
        onMouseEnter={() => setHover(n)} onClick={() => onChange(n)} className={n <= (hover || value) ? 'lit' : ''}>
        <Star fill="currentColor" size={compact ? 22 : 35} />
      </button>)}
    </div>
    {!compact && <small><span>1 · {metric.low}</span><span>5 · {metric.high}</span></small>}
  </div>
}

function Discussion({ person, endpoint, field, initial, mine, drafts, change, save, busy, error, readOnly }) {
  const [page, setPage] = useState(initial)
  const [loading, setLoading] = useState(!initial)
  const [issue, setIssue] = useState('')
  const note = field ? field.id+'Note' : 'comment'
  const value = key => drafts[key] ?? mine?.[key] ?? ''
  const message = value(note)
  useEffect(() => {
    if (initial) return
    let live = true
    api(endpoint+'/reviews?field='+field.id).then(result => {
      if (live) setPage(result)
    }).catch(err => { if (live) setIssue(err.message) }).finally(() => { if (live) setLoading(false) })
    return () => {live = false}
  }, [endpoint,field,initial])

  async function more() {
    setLoading(true)
    setIssue('')
    try {
      const result = await api(endpoint+'/reviews?before='+page.nextBefore+(field ? '&field='+field.id : ''))
      setPage({ ...result, reviews: [...page.reviews, ...result.reviews] })
    } catch (err) { setIssue(err.message) }
    finally { setLoading(false) }
  }

  function submit(e) {
    e.preventDefault()
    const patch = { [note]: message }
    if (field) patch[field.id] = value(field.id)
    else {
      patch.course = value('course')
      for (const {id} of metrics) if (value(id)) patch[id] = value(id)
    }
    save(patch)
  }

  return <>
    <div className="discussion-person"><Portrait person={person}/><strong>{person.name}</strong>{person.code && <b className="code">{person.code}</b>}</div>
    <h2 id="discussion-title">{field?.label || 'Overall review'}</h2>
    {!readOnly && <form onSubmit={submit}>
      <fieldset disabled={busy}>
      <p className="question">{field?.prompt || 'Inki class ka overall experience kaisa tha?'}</p>
      {field ? <Picker metric={field} value={value(field.id)} onChange={n => change(field.id,n)} /> :
        <details className="quick">
          <summary>Stars do · 7 fields <ChevronDown size={16}/></summary>
          <p>Jo experience kiya hai, bas usi ko rate karo.</p>
          {metrics.map(m => <Picker key={m.id} metric={m} compact value={value(m.id)} onChange={n => change(m.id,n)} />)}
        </details>}
      {!field && <label className="form-label">Course <span>(optional)</span>
        <input value={value('course')} onChange={e => change('course',e.target.value)} maxLength={80} placeholder="Course code ya naam" />
      </label>}
      <label className="form-label">{field ? field.label+' par comment' : 'Apna review likho'}
        <textarea rows="3" maxLength={600} value={message} onChange={e => change(note,e.target.value)}
          placeholder={field ? 'Koi example ya tip? (optional)' : 'Juniors ko kya batana chahoge?'} />
      </label>
      <div className="privacy"><small>Naam nahi dikhega. Personal details mat likhna.</small><small>{message.length}/600</small></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary save" disabled={busy}>{busy ? 'Saving…' : (field ? mine?.[field.id] : mine?.comment) ? 'Update karo' : field ? 'Rating bhejo' : 'Review bhejo'}</button>
      </fieldset>
    </form>}
    <h3 className="discussion-heading">Students kya kehte hain?</h3>
    {page?.reviews.map(review => <article className="response" key={review.id}>
      <header><strong>{review.id === mine?.id ? 'Tumhara review' : 'Anonymous'}</strong>
        {review.rating != null && <span className="score-pill"><Star size={14} fill="currentColor"/>{review.rating.toFixed(1)}</span>}
      </header>
      <p>{review.comment}</p>
      <small>{!field && review.course ? review.course+' · ' : ''}{formatDate(review.publishedAt)}</small>
    </article>)}
    {issue && <p role="alert">{issue}</p>}
    {loading ? <p role="status">Comments aa rahe hain…</p> : page?.nextBefore ?
      <button className="button button-outline" onClick={more}>Aur comments dekho</button> :
      !page?.reviews.length && !issue && <p className="empty-comments">Abhi tak koi comment nahi. Pehla tum likho!</p>}
  </>
}

function OfficialDetails({ person, details }) {
  if (!person.interests && !details) return null
  return <aside className="profile-panel official-details" aria-labelledby="about-faculty">
    <h2 id="about-faculty"><BookOpen size={21} /> Faculty information</h2>
    {person.interests && <div className="research-interests"><h3>Research interests</h3><p>{person.interests}</p></div>}
    {details?.sections.map(section => <details key={section.name}>
      <summary>{section.name}<ChevronDown size={17} /></summary>
      <div className="official-content">
        {section.intro?.map((line, index) => <p key={index}>{line}</p>)}
        {section.entries?.map((entry, index) => <div key={index} className="official-entry">
          <h3>{entry.heading}</h3>
          <ul>{entry.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>
          {entry.links.length > 0 && <div className="official-links">{entry.links.map(({ url, label }, linkIndex) => <a key={linkIndex} href={url} target="_blank" rel="noreferrer">{label || 'Open link'} <ArrowUpRight size={14} /></a>)}</div>}
        </div>)}
        {section.links?.map((url, index) => <a className="text-link" key={url} href={url} target="_blank" rel="noreferrer">Photo {index + 1} <ArrowUpRight size={14} /></a>)}
      </div>
    </details>)}
    {details?.contact && Object.keys(details.contact).length > 0 && <details><summary>Contact and links<ChevronDown size={17} /></summary>
      <dl className="official-content contact-list">{Object.entries(details.contact).filter(([label]) => !['Name', 'Designation'].includes(label)).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{/^https?:\/\//i.test(value) ? <a href={value} target="_blank" rel="noreferrer">Open link <ArrowUpRight size={14} /></a> : value}</dd></div>)}</dl>
    </details>}
  </aside>
}

function ProfilePage({ person, refreshCommunity, notify }) {
  const { state } = useLocation()
  const [params,setParams] = useSearchParams()
  const field = metrics.find(m => m.id === params.get('field'))
  const [profile,setProfile] = useState({})
  const [drafts,setDrafts] = useState({})
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [version,setVersion] = useState(0)
  const panel = useRef()
  const endpoint = 'faculty/'+person.id
  const { score, mine } = profile
  useEffect(() => {
    let live = true
    const previous = document.title
    document.title = person.name+' · Profinder'
    api(endpoint).then(data => { if (live) setProfile(data) }).catch(err => { if (live) setProfile({error:err.message}) })
    return () => {live = false; document.title = previous}
  }, [endpoint,person])
  function focusPanel() {
    panel.current?.focus({ preventScroll:true })
    panel.current?.scrollIntoView({block:'start'})
  }
  const ready = !!(score || profile.readOnly)
  useEffect(() => {
    if (ready && (field || params.has('review'))) focusPanel()
  }, [ready,field,params])

  function select(metric) {
    setError('')
    setParams(metric ? {field: metric.id} : {review:1}, {replace:true, state})
    focusPanel()
  }
  async function share() {
    const url = location.origin+location.pathname+(field ? '?field='+field.id : '')
    try {
      if (navigator.share) await navigator.share({title: document.title, url})
      else { await navigator.clipboard.writeText(url); notify('Link copy ho gaya!') }
    } catch(err) { if(err.name !== 'AbortError') window.prompt('Profile link',url) }
  }
  async function save(patch) {
    if (busy) return
    if (!patch && !window.confirm('Iss prof ke saare stars aur comments delete karein?')) return
    if (patch && field && !patch[field.id]) return setError('Pehle 1 se 5 stars chuno.')
    if (patch && !field && !patch.comment.trim() && !metrics.some(m => patch[m.id])) return setError('Review likho ya stars do.')
    setBusy(true)
    setError('')
    try {
      const result = await api(endpoint+'/review', patch ? {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(patch),
      } : {method:'DELETE'})
      setProfile(old => ({...old,...result,mine: result.review ?? null}))
      setDrafts(old => patch ? Object.fromEntries(Object.entries(old).filter(([key]) => !(key in patch))) : {})
      setVersion(n => n+1)
      notify(patch ? 'Save ho gaya. Shukriya!' : 'Review delete ho gaya.')
      refreshCommunity(true)
    } catch(err) { setError(err.message) }
    finally {setBusy(false)}
  }
  return <main id="main" className="container master">
    <section className="sunset">
      <div className="profile-nav">
        <Link to={state?.directoryPath || '/#directory'} className="button button-primary"><ArrowLeft size={17}/>Saare profs</Link>
        <button className="button peach" onClick={share}><Share2 size={17}/>Share</button>
      </div>
      <div className="identity">
        <div>
          <div className="faculty-tags">{person.code && <b className="code">{person.code}</b>}
            {person.departments.map(id => <span className="tag" key={id}>{departmentLabels[id]}</span>)}</div>
          <h1>{person.name}</h1>
          <p>{[person.title,person.department].filter(Boolean).join(' · ')}</p>
          <div className="overall"><strong>{score?.average?.toFixed(1) ?? '–'}</strong><Star fill="#ffca68" strokeWidth={1.4}/>
            <div><b>{score?.count || 0} ratings</b><small>Overall · out of 5</small></div>
          </div>
          {ready && !profile.readOnly && <button className="button peach" disabled={busy} onClick={() => select(null)}><MessageCircle size={17}/>Overall review likho</button>}
        </div>
        {design === 'midnight' ? <NightPortrait person={person} /> : <Portrait person={person} eager />}
      </div>
    </section>
    {profile.error ? <p role="alert">{profile.error}</p> : !ready ? <p role="status">Ratings aa rahi hain…</p> :
      <div className="board">
        <section className="breakdown">
          <h2>Class ka kya scene hai?</h2>
          <p>Field pe tap karo, stars do aur comments padho.</p>
          <div className="fields" role="group" aria-label="Review category">
            {[null,...metrics].map(metric => {
              const value = metric ? score?.metrics[metric.id] : score
              const active = field?.id === metric?.id
              return <button key={metric?.id || 'all'} aria-pressed={active} disabled={busy}
                onClick={() => select(metric)}>
                <span><strong>{metric?.label || 'Overall review'}</strong>
                  <small><MessageCircle size={14}/> {value?.comments || 0} · {value?.count || 0} ratings</small>
                </span>
                <span><Stars value={value?.average}/><b>{value?.average?.toFixed(1) ?? '–'}</b></span>
              </button>
            })}
          </div>
          <p className="formula">Overall mein har reviewer ka average ek baar count hota hai. Blank fields skip hote hain.</p>
        </section>
        <section className="profile-panel discussion" ref={panel} tabIndex="-1" aria-labelledby="discussion-title">
          <button className="return-fields text-link" onClick={() => document.querySelector('.breakdown').scrollIntoView()}>↑ Saari ratings</button>
          <Discussion person={person} key={(field?.id || 'all')+version} endpoint={endpoint} field={field} initial={field ? null : profile}
            mine={mine} drafts={drafts} change={(key,value) => setDrafts(old => ({...old,[key]:value}))}
            save={save} busy={busy} error={error} readOnly={profile.readOnly}/>
          {mine && <button className="button delete-button" disabled={busy} onClick={() => save(null)}><Trash2 size={15}/>Iss prof par meri saari ratings aur comments hatao</button>}
        </section>
      </div>}
    {person.profileUrl && <a className="button button-outline source" target="_blank" href={person.profileUrl} rel="noreferrer">Official profile <ArrowUpRight size={16}/></a>}
    {person.sheetOnly && <p className="source">Naam aur branch timetable code sheet se hain.</p>}
    <OfficialDetails person={person} details={profile.details}/>
  </main>
}

export default function Profile(props) {
  const person = facultyById.get(useParams().id)
  return person ? <ProfilePage {...props} key={person.id} person={person}/> : <NotFound/>
}
