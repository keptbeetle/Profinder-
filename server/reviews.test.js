import assert from 'node:assert/strict'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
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
  const server = createApp(store).listen(0,'127.0.0.1')
  await new Promise(resolve => server.once('listening',resolve))
  t.after(()=>server.close())
  const base = 'http://127.0.0.1:'+server.address().port+'/api/faculty/atul-gupta/'
  const first = await (await fetch(base+'reviews?field=labs')).json()
  assert.equal(first.reviews.length,12)
  const second = await (await fetch(base+'reviews?field=labs&before='+first.nextBefore)).json()
  assert.equal(second.reviews.length,3)
  assert.equal(second.nextBefore,null)
  assert.equal((await fetch(base+'reviews?field=invalid')).status,400)
  for (const data of [{labs:6},{labs:1.2},{labsNote:'missing rating'},{comment:'x'.repeat(601)}]) {
    assert.equal((await fetch(base+'review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).status,400)
  }
})
