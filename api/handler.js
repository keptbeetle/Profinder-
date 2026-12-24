import { createClient } from '@libsql/client/web'
import { createApp } from '../server/app.js'
import { initializeReviews, makeReviewStore } from '../server/review-store.js'

const url = process.env.TURSO_DATABASE_URL
const authToken = process.env.TURSO_AUTH_TOKEN
const database = url && authToken ? createClient({ url, authToken }) : null
let ready
const query = async (sql, args = []) => (await database.execute({ sql, args })).rows

const store = database && makeReviewStore(async (sql, args = []) => {
  ready ??= initializeReviews(query, sql => database.executeMultiple(sql)).catch(error => {
    ready = undefined
    throw error
  })
  await ready
  return query(sql, args)
})

const app = createApp(store, { publicHttps: true })

export default function handler(req, res) {
  const requestUrl = new URL(req.url, 'https://profinder.invalid')
  if (requestUrl.pathname === '/api/handler') {
    const route = requestUrl.searchParams.getAll('profinderRoute').at(-1) ?? ''
    requestUrl.searchParams.delete('profinderRoute')
    req.url = `/api/${route.split('/').map(encodeURIComponent).join('/')}${requestUrl.search}`
  }
  return app(req, res)
}
