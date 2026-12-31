import { randomUUID } from 'node:crypto'
import express from 'express'
import { faculty } from '../shared/directory.js'
import details from '../data/faculty-details.json' with { type: 'json' }
import { metrics, isRating } from '../shared/ratings.js'

const facultyIds = new Set(faculty.map(person => person.id))

export function createApp(store, { publicHttps = false } = {}) {
  const app = express()
  app.disable('x-powered-by')

  app.use('/api', express.json({ limit: '24kb' }), (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const origin = req.get('Origin')
    const protocol = publicHttps ? 'https' : req.protocol
    const expectedOrigin = process.env.APP_ORIGIN || `${protocol}://${req.get('host')}`
    if (['POST', 'DELETE'].includes(req.method) && (
      (origin && origin !== expectedOrigin) || req.get('Sec-Fetch-Site') === 'cross-site'
    )) {
      return res.status(403).json({ error: 'Please submit your review from Profinder.' })
    }
    next()
  })

  function visitor(req, res) {
    const existing = req.headers.cookie?.match(/(?:^|;\s*)profinder_visitor=([\da-f-]{36})(?:;|$)/i)?.[1]
    if (existing) return existing
    const id = randomUUID()
    res.cookie('profinder_visitor', id, {
      httpOnly: true,
      sameSite: 'lax',
      secure: publicHttps || req.secure || process.env.APP_ORIGIN?.startsWith('https://') || false,
      maxAge: 1000 * 60 * 60 * 24 * 365,
    })
    return id
  }

  app.get('/api/community', async (_req, res) => {
    if (!store) return res.json({ stats: {}, recent: [], readOnly: true })
    const community = await store.community()
    if (publicHttps) res.set('Vercel-CDN-Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30')
    res.json(community)
  })

  app.get('/api/rankings', async (_req, res) => {
    if (!store) return res.json({ stats: {}, readOnly: true })
    const stats = await store.rankings()
    // Share one short-lived snapshot across viewers. No cookies or review text.
    if (publicHttps) res.set('Vercel-CDN-Cache-Control', 'public, s-maxage=2')
    res.json({ stats })
  })

  app.get('/api/my-reviews', async (req, res) => {
    res.json(store ? await store.ownReviews(visitor(req, res)) : [])
  })

  app.param('facultyId', (_req, res, next, id) => {
    if (!facultyIds.has(id)) return res.status(404).json({ error: 'Faculty member not found.' })
    next()
  })

  app.use('/api/faculty/:facultyId', (req, res, next) => {
    const field = req.query.field
    if (field !== undefined && !metrics.some(m => m.id === field)) {
      return res.status(400).json({ error: 'Unknown rating category.' })
    }
    next()
  })

  app.get('/api/faculty/:facultyId', async (req, res) => {
    const { facultyId } = req.params
    const reviews = store ? await store.profile(facultyId, visitor(req, res), req.query.field) : { reviews: [], mine: null, readOnly: true }
    res.json({ ...reviews, details: details[facultyId] ?? null })
  })

  app.get('/api/faculty/:facultyId/reviews', async (req, res) => {
    const before = req.query.before
    const cursor = typeof before === 'string' && /^\d+$/.test(before) ? Number(before) : NaN
    if (before !== undefined && (!Number.isSafeInteger(cursor) || cursor < 1)) {
      return res.status(400).json({ error: 'The review page could not be found.' })
    }
    res.json(store ? await store.page(req.params.facultyId, before === undefined ? null : cursor, req.query.field) : { reviews: [], nextBefore: null })
  })

  app.post('/api/faculty/:facultyId/review', async (req, res) => {
    if (!store) return res.status(503).json({ error: 'Reviews are unavailable in this directory preview.' })
    const body = req.body ?? {}
    const patch = {}
    for (const { id } of metrics) {
      if (body[id] === undefined && body[id+'Note'] === undefined) continue
      if (!isRating(body[id])) return res.status(400).json({ error: 'Choose 1 to 5 stars for each field you review.' })
      patch[id] = body[id]
    }
    for (const key of ['course', 'comment', ...metrics.map(m => m.id+'Note')]) {
      const value = body[key]
      if (value === undefined) continue
      if (typeof value !== 'string' || value.trim().length > (key === 'course' ? 80 : 600)) {
        return res.status(400).json({ error: 'Use up to 80 characters for the course and 600 for each comment.' })
      }
      patch[key] = value.trim()
    }
    if (!patch.comment && !metrics.some(m => patch[m.id])) {
      return res.status(400).json({ error: 'Write a review or give a star rating.' })
    }
    const { facultyId } = req.params
    const review = await store.save(facultyId, visitor(req, res), patch)
    const [page, score] = await Promise.all([store.page(facultyId, null, req.query.field), store.score(facultyId)])
    res.json({ ...page, score, review })
  })

  app.delete('/api/faculty/:facultyId/review', async (req, res) => {
    if (!store) return res.status(503).json({ error: 'Reviews are unavailable in this directory preview.' })
    const { facultyId } = req.params
    await store.remove(facultyId, visitor(req, res))
    const [page, score] = await Promise.all([store.page(facultyId, null, req.query.field), store.score(facultyId)])
    res.json({ ...page, score, ok: true })
  })

  app.use('/api', (_req, res) => res.status(404).json({ error: 'This endpoint does not exist.' }))
  app.use('/api', (error, _req, res, _next) => {
    if (error.status === 400 || error.status === 413) {
      return res.status(error.status).json({ error: 'The review could not be read. Check its length and try again.' })
    }
    console.error('Review API request failed:', error.code || error.name)
    res.status(500).json({ error: 'Something went wrong. Please try again.' })
  })

  return app
}
