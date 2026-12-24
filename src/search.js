import Fuse from 'fuse.js'
import { faculty, departmentLabels, normalize } from './data.js'

const branchCodes = { design: 'ds', sciences: 'ns', arts: 'la' }
const clean = text => normalize(text).replace(/^(?:dr|prof|professor) /, '')
const index = faculty.map(person => {
  const name = clean(person.name)
  const parts = name.split(' ')
  const branches = person.departments.flatMap(id => [id, branchCodes[id], normalize(departmentLabels[id])])
  const codes = [person.code, ...person.aliases].filter(Boolean).map(normalize)
  return {
    person, name, codes, branches, compact: name.replaceAll(' ', ''),
    short: parts[0] + ' ' + parts.at(-1),
    terms: normalize([name, person.department, ...branches, person.title, person.interests, ...codes].join(' ')),
  }
})
const fuzzy = new Fuse(index, {
  keys: ['name', 'short', 'compact'], ignoreLocation: true,
  threshold: 0.36, includeScore: true, ignoreFieldNorm: true,
})

export function searchFaculty(query, department = 'all') {
  const q = clean(query)
  const compact = q.replaceAll(' ', '')
  const tokens = q.split(' ')
  const scores = new Map()
  if (q.length >= 3) {
    for (const { item, score } of fuzzy.search(q)) scores.set(item, 10 + score)
  }
  for (const item of index) {
    const { name, codes, branches, terms } = item
    if (department !== 'all' && !item.person.departments.includes(department)) {
      scores.delete(item)
      continue
    }
    if (!q || codes.includes(compact) || name === q) scores.set(item, 0)
    else if (branches.includes(q) || name.startsWith(q) || item.compact.startsWith(compact)) scores.set(item, 1)
    else if (name.split(' ').some(word => word.startsWith(q)) || codes.some(c => c.startsWith(q))) scores.set(item, 2)
    else if (tokens.every(t => name.includes(t))) scores.set(item, 3)
    else if (tokens.every(t => terms.split(' ').some(term => term.startsWith(t)))) scores.set(item, 5)
  }
  return Array.from(scores).sort(([a,x],[b,y]) => x-y || a.name.localeCompare(b.name)).map(([item]) => item.person)
}
