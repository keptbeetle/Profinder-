import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium, expect as playwrightExpect, request } from '@playwright/test'

assert.ok(process.env.SMOKE_BASE_URL, 'Set SMOKE_BASE_URL to the target site')
const target = new URL(process.env.SMOKE_BASE_URL)
assert.ok(target.protocol === 'https:' || target.origin.startsWith('http://127.0.0.1:'), 'Use HTTPS or a loopback test server')
const baseURL = target.origin
const stateFile = process.env.SMOKE_STATE_FILE
const profilePath = '/faculty/atul-gupta'
const profileApi = `/api${profilePath}`
const reviewApi = `${profileApi}/review`
const timeout = 15_000
const expect = playwrightExpect.configure({ timeout })

async function readJson(response, action) {
  assert.equal(response.status(), 200, `${action} returned HTTP ${response.status()}`)
  return response.json()
}

async function readProfile(api) {
  const profile = await readJson(await api.get(profileApi, { maxRedirects: 0 }), 'Read review profile')
  assert.ok(Object.hasOwn(profile, 'mine') && !profile.readOnly && Array.isArray(profile.reviews), 'Expected a writable review profile')
  return profile
}

async function cleanup(state) {
  assert.equal(state.origin, baseURL, 'Cleanup state belongs to a different site')
  // A separate request context still works if the test page or browser has crashed.
  const api = await request.newContext({
    baseURL,
    timeout: 8_000,
    storageState: { cookies: [state.cookie], origins: [] },
  })
  try {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        let profile = await readProfile(api)
        if (profile.mine) {
          assert.ok([state.comment, state.editedComment].includes(profile.mine.comment), 'Refusing to delete a review from outside this run')
          const result = await readJson(await api.delete(reviewApi, {
            headers: { Origin: baseURL },
            maxRedirects: 0,
          }), 'Cleanup delete')
          assert.equal(result.ok, true)
          profile = await readProfile(api)
        }
        assert.ok(profile.mine === null, 'The temporary review is still owned by this session')
        assert.ok(!profile.reviews.some(review => [state.comment, state.editedComment].includes(review.comment)), 'The temporary review is still public')
        if (stateFile) await rm(stateFile, { force: true })
        console.log('Confirmed the temporary review is gone.')
        return
      } catch (error) {
        if (attempt === 3) throw new Error(`Cleanup could not verify removal of: ${state.comment}`, { cause: error })
        await delay(1_000)
      }
    }
  } finally {
    await api.dispose()
  }
}

function waitForWrite(page, method) {
  return page.waitForResponse(response =>
    response.url() === `${baseURL}${reviewApi}` && response.request().method() === method,
    { timeout },
  )
}

async function runSmoke() {
  const browser = await chromium.launch()
  let state
  try {
    const page = await browser.newPage({ baseURL })
    page.setDefaultTimeout(timeout)
    const response = await page.goto(profilePath)
    assert.equal(response.status(), 200, 'Open the deployed faculty profile')
    assert.equal(new URL(page.url()).origin, baseURL, 'The profile redirected to a different site')

    const discussion = page.getByRole('region', { name: 'Overall review', exact: true })
    const textbox = discussion.getByRole('textbox', { name: 'Apna review likho' })
    const postButton = discussion.getByRole('button', { name: 'Review bhejo' })
    await expect(postButton).toBeEnabled()
    assert.ok((await readProfile(page.request)).mine === null, 'The fresh browser already owns a review')

    const cookies = await page.context().cookies(baseURL)
    const cookie = cookies.find(entry => entry.name === 'profinder_visitor')
    assert.ok(cookie?.httpOnly, 'The review API did not set an ownership cookie')
    if (target.protocol === 'https:') assert.ok(cookie.secure, 'The ownership cookie must be secure on HTTPS')
    const marker = randomUUID()
    const comment = `Temporary Profinder deployment check (${marker}).`
    const editedComment = `${comment} Edited.`
    const cleanupState = { origin: baseURL, cookie, comment, editedComment }
    // Keep the one-use cookie private so an Actions cleanup step can recover after a failed run.
    if (stateFile) await writeFile(stateFile, JSON.stringify(cleanupState), { mode: 0o600, flag: 'wx' })
    state = cleanupState

    const review = discussion.getByRole('article').filter({ hasText: marker })
    await textbox.fill(comment)
    const [posted] = await Promise.all([waitForWrite(page, 'POST'), postButton.click()])
    const created = await readJson(posted, 'Post review')
    assert.equal(created.review.comment, comment)
    await page.reload()
    await expect(review.getByText(comment, { exact: true })).toBeVisible()
    console.log('Post persisted after reloading the profile.')

    await textbox.fill(editedComment)
    const editButton = discussion.getByRole('button', { name: 'Update karo' })
    const [edited] = await Promise.all([waitForWrite(page, 'POST'), editButton.click()])
    const updated = await readJson(edited, 'Edit review')
    assert.equal(updated.review.id, created.review.id, 'The edit must update the original review')
    await page.reload()
    await expect(review.getByText(editedComment, { exact: true })).toBeVisible()
    await expect(review.getByText(comment, { exact: true })).toHaveCount(0)
    console.log('Edit persisted on the same review after reloading.')

    const removeButton = discussion.getByRole('button', { name: /meri saari ratings aur comments hatao/ })
    const [deleted, dialogType] = await Promise.all([
      waitForWrite(page, 'DELETE'),
      page.waitForEvent('dialog').then(async dialog => {
        await dialog.accept()
        return dialog.type()
      }),
      removeButton.click(),
    ])
    assert.equal(dialogType, 'confirm')
    assert.equal((await readJson(deleted, 'Delete review')).ok, true)
    await page.reload()
    await expect(postButton).toBeEnabled()
    await expect(review).toHaveCount(0)
    console.log('Delete persisted after reloading the profile.')
  } finally {
    try {
      if (state) await cleanup(state)
    } finally {
      await browser.close()
    }
  }
}

if (process.argv[2] === '--cleanup') {
  assert.ok(stateFile, 'Cleanup requires SMOKE_STATE_FILE')
  const savedState = await readFile(stateFile, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })
  if (savedState) await cleanup(JSON.parse(savedState))
} else {
  await runSmoke()
}
