import { faculty } from '../shared/directory.js'
export { faculty, departments, source } from '../shared/directory.js'
export const facultyById = new Map(faculty.map(person => [person.id, person]))
export const departmentLabels = { cse: 'CSE', design: 'Design', ece: 'ECE', me: 'Mechanical', sciences: 'Natural Sciences', arts: 'Liberal Arts' }
export const formatDate = date => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date))
export const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()

export async function api(path, options) {
  const response = await fetch(`/api/${path}`, options)
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.')
  return result
}
