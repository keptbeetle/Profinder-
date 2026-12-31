import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { createClient } from '@libsql/client'
import { searchFaculty } from '../src/search.js'
import { faculty } from '../shared/directory.js'
import { initializeReviews, makeReviewStore } from './review-store.js'
import { createApp } from './app.js'

test('codes, case, partial and misspelled names', () => {
  for (const p of faculty.filter(p => p.code)) assert.equal(searchFaculty(p.code.toLowerCase())[0].id,p.id)
  for (const [query, expected] of [['sgd','gowthaman-s'], ['aKshy pndey','akshay-pandey'], ['atlu gupta','atul-gupta'], ['sachn','sachin-kumar']]) {
    assert.equal(searchFaculty(query)[0].id, expected)
  }
  assert.ok(searchFaculty('gupta', 'cse').every(p => p.departments.includes('cse')))
})

async function setup(t, legacy = '') {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  if (legacy) db.exec(legacy)
  const query = (sql, args = []) => db.prepare(sql).all(...args)
  const init = () => initializeReviews(query, sql => db.exec(sql))
  await init()
  return { store:makeReviewStore(query), init }
}

async function startReviewApi(t, store) {
  const server = createApp(store).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}/api`
}

test('legacy ratings migrate once, leaving retired PDFs out of new scores', async t => {
  const {store,init} = await setup(t, `
    CREATE TABLE reviews(id, faculty_id, visitor_id, teaching, grading, materials, course, comment, published_at);
    INSERT INTO reviews VALUES(1,'p','v',5,4,1,'','good','2026-01-01');
  `)
  assert.equal((await store.score('p')).average,4.5)
  await store.remove('p','v')
  await init()
  assert.equal((await store.score('p')).count,0)
})

test('the HTTP API migrates legacy campus ratings and aggregates new reviews with libSQL', async t => {
  const database = createClient({ url: 'file::memory:' })
  t.after(() => database.close())
  await database.executeMultiple(`
    CREATE TABLE reviews(id, faculty_id, visitor_id, teaching, grading, materials, course, comment, published_at, extra_ratings);
    INSERT INTO reviews VALUES(1,'ayan-seal','legacy',5,3,1,'CS101','Legacy review','2026-01-01','{"labs":4}');
  `)
  const query = async (sql, args = []) => (await database.execute({ sql, args })).rows
  await initializeReviews(query, sql => database.executeMultiple(sql))
  const api = await startReviewApi(t, makeReviewStore(query))
  const profileUrl = `${api}/faculty/ayan-seal`

  const profileResponse = await fetch(profileUrl)
  assert.equal(profileResponse.status, 200)
  const profile = await profileResponse.json()
  assert.equal(profile.score.average, 4)
  assert.equal(profile.score.metrics.labs.average, 4)
  assert.equal(profile.reviews[0].comment, 'Legacy review')
  assert.equal(profile.reviews[0].course, 'CS101')

  const posted = await fetch(`${profileUrl}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grading: 2 }),
  })
  assert.equal(posted.status, 200)
  assert.equal((await posted.json()).score.average, 3)

  const communityResponse = await fetch(`${api}/community`)
  assert.equal(communityResponse.status, 200)
  const community = await communityResponse.json()
  assert.deepEqual(community.stats['ayan-seal'], { average: 3, count: 2 })
  const rankings = await fetch(`${api}/rankings`)
  assert.equal(rankings.headers.get('set-cookie'), null)
  assert.deepEqual(await rankings.json(), { stats: community.stats })
})

test('independent field updates, equal reviewer weights, text-only comments and deletion', async t => {
  const {store} = await setup(t)
  await store.save('p','a',{teaching:3,teachingNote:'helpful'})
  await store.save('p','a',{grading:5})
  await store.save('p','b',{teaching:2})
  await store.save('p','c',{comment:'overall'})
  const profile = await store.profile('p','a')
  assert.equal(profile.score.average,3)
  assert.equal(profile.score.metrics.teaching.average,2.5)
  assert.equal(profile.score.metrics.grading.count,1)
  assert.equal(profile.mine.teachingNote,'helpful')
  assert.equal(profile.reviews.length,1)
  assert.equal(profile.reviews[0].comment,'overall')
  assert.equal((await store.page('p',null,'teaching')).reviews[0].comment,'helpful')
  await store.save('p','a',{teaching:5})
  assert.equal((await store.community()).stats.p.average,3.5)
  await store.remove('p','b')
  assert.equal((await store.community()).stats.p.average,5)
  await store.remove('p','a')
  assert.equal((await store.community()).stats.p,undefined)
})

test('field-specific pagination and request validation',async t => {
  const {store} = await setup(t)
  for(let i=0;i<15;i++) await store.save('atul-gupta',String(i),{labs:5,labsNote:String(i)})
  const api = await startReviewApi(t, store)
  const base = api+'/faculty/atul-gupta/'
  const first = await (await fetch(base+'reviews?field=labs')).json()
  assert.equal(first.reviews.length,12)
  const second = await (await fetch(base+'reviews?field=labs&before='+first.nextBefore)).json()
  assert.equal(second.reviews.length,3)
  assert.equal(second.nextBefore,null)
  assert.deepEqual([...first.reviews, ...second.reviews].map(review => Number(review.comment)),
    Array.from({ length: 15 }, (_, index) => 14 - index))
  assert.equal((await fetch(base+'reviews?field=invalid')).status,400)
  for (const data of [{labs:6},{labs:1.2},{labsNote:'missing rating'},{comment:'x'.repeat(601)}]) {
    assert.equal((await fetch(base+'review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).status,400)
  }
})

test('malformed payloads and invalid page cursors return JSON errors without saving a review', async t => {
  const { store } = await setup(t)
  const api = await startReviewApi(t, store)
  const profileUrl = `${api}/faculty/atul-gupta`
  const malformed = await fetch(`${profileUrl}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"teaching":4',
  })
  assert.equal(malformed.status, 400)
  assert.equal((await malformed.json()).error, 'The review could not be read. Check its length and try again.')

  for (const query of ['before=0', 'before=-1', 'before=9007199254740992', 'before=1&before=2']) {
    const invalid = await fetch(`${profileUrl}/reviews?${query}`)
    assert.equal(invalid.status, 400, query)
    assert.equal((await invalid.json()).error, 'The review page could not be found.', query)
  }

  const profile = await (await fetch(profileUrl)).json()
  assert.equal(profile.score.count, 0)
  assert.deepEqual(profile.reviews, [])
})

test('review authors can edit and delete their own public review', async t => {
  const { store } = await setup(t)
  const api = await startReviewApi(t, store)
  const facultyId = 'atul-gupta'
  const profileUrl = `${api}/faculty/${facultyId}`
  const reviewUrl = `${profileUrl}/review`

  const posted = await fetch(reviewUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ teaching: 4, comment: 'Clear explanations' }),
  })
  assert.equal(posted.status, 200)
  const authorCookie = posted.headers.get('set-cookie')?.split(';')[0]
  assert.match(authorCookie ?? '', /^profinder_visitor=/)
  const { review } = await posted.json()
  assert.equal(review.comment, 'Clear explanations')

  const updated = await fetch(reviewUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: authorCookie },
    body: JSON.stringify({ comment: 'Clear examples and explanations' }),
  })
  assert.equal(updated.status, 200)
  const edited = await updated.json()
  assert.equal(edited.review.id, review.id)
  assert.equal(edited.review.teaching, 4)
  assert.deepEqual(edited.reviews.map(entry => entry.id), [review.id])

  const otherProfile = await fetch(profileUrl)
  const otherCookie = otherProfile.headers.get('set-cookie')?.split(';')[0]
  assert.match(otherCookie ?? '', /^profinder_visitor=/)
  assert.notEqual(otherCookie, authorCookie)
  const publicProfile = await otherProfile.json()
  assert.equal(publicProfile.mine, null)
  assert.equal(publicProfile.reviews[0].comment, 'Clear examples and explanations')

  const otherDeletion = await fetch(reviewUrl, { method: 'DELETE', headers: { Cookie: otherCookie } })
  assert.equal(otherDeletion.status, 200)
  const remaining = await otherDeletion.json()
  assert.deepEqual(remaining.reviews.map(entry => entry.id), [review.id])

  const authorHeaders = { Cookie: authorCookie }
  const mine = await (await fetch(`${api}/my-reviews`, { headers: authorHeaders })).json()
  assert.deepEqual(mine.map(entry => [entry.id, entry.facultyId]), [[review.id, facultyId]])

  const removed = await fetch(reviewUrl, { method: 'DELETE', headers: authorHeaders })
  assert.equal(removed.status, 200)
  const afterDeletion = await removed.json()
  assert.deepEqual(afterDeletion.reviews, [])
  assert.equal(afterDeletion.score.count, 0)
  assert.deepEqual(await (await fetch(`${api}/my-reviews`, { headers: authorHeaders })).json(), [])
})
