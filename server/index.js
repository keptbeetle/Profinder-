import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createApp } from './app.js'
import { initializeReviews, makeReviewStore } from './review-store.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const dbPath = process.env.DB_PATH || resolve(root, 'storage/reviews.sqlite')
if (dbPath !== ':memory:') mkdirSync(dirname(resolve(dbPath)), { recursive: true })
const db = new DatabaseSync(dbPath)
db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')
const query = (sql, args = []) => db.prepare(sql).all(...args)
await initializeReviews(query, sql => db.exec(sql))
const app = createApp(makeReviewStore(query))

if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite')
  const vite = await createServer({ root, server: { middlewareMode: true } })
  app.use(vite.middlewares)
} else {
  const dist = resolve(root, 'dist')
  app.use(express.static(dist))
  app.get('/{*path}', (_req, res) => res.sendFile(resolve(dist, 'index.html')))
}

const port = Number(process.env.PORT || 5173)
const host = process.env.HOST || '127.0.0.1'
app.listen(port, host, () => console.log(`Profinder is running at http://${host}:${port}`))
