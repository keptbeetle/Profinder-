import { expect, test } from '@playwright/test'
import { faculty } from '../shared/directory.js'

test('loads every available faculty portrait, including cards below the viewport', async ({ page }) => {
  await page.goto('/?limit=100')
  await expect(page.locator('.faculty-card')).toHaveCount(faculty.length)
  const images = page.locator('.faculty-card .portrait img')
  await expect(images).toHaveCount(faculty.filter(p => p.image).length)
  await expect.poll(() => images.evaluateAll(elements => elements.filter(image =>
    image.complete && image.naturalWidth > 0 && image.dataset.loaded === 'true'
  ).length), { timeout: 15000 }).toBe(faculty.filter(p => p.image).length)
  const failures = await images.evaluateAll(elements => elements.filter(image => {
    const frame = image.parentElement.getBoundingClientRect()
    const rect = image.getBoundingClientRect()
    return Math.abs(rect.width - (frame.width - 2)) > 2 || rect.height > frame.height
  }).map(image => image.src))
  expect(failures).toEqual([])
})

test('shows initials while loading, retries transient failures and recovers the photo', async ({ page }) => {
  let requests = 0
  await page.route('**/faculty/gowthaman-s.webp*', async route => {
    requests++
    if (requests < 3) await route.fulfill({ status: 503, body: 'Temporarily unavailable' })
    else await route.continue()
  })
  await page.goto('/?q=SGM')
  const card = page.locator('.faculty-card[href="/faculty/gowthaman-s"]')
  const portrait = card.locator('.portrait')
  await expect(portrait).toHaveText('GS')
  await expect(portrait.locator('img[data-loaded="true"]')).toBeVisible({ timeout: 10000 })
  expect(requests).toBe(3)
  await expect(card.locator('.code')).toHaveText('SGM')
})

test('keeps initials visible after bounded retries are exhausted', async ({ page }) => {
  let requests = 0
  await page.route('**/faculty/jitendar-kumar-tiwari.webp*', async route => {
    requests++
    await route.abort()
  })
  await page.goto('/?q=Jitendar')
  const portrait = page.locator('.faculty-card .portrait')
  await expect.poll(() => requests).toBe(3)
  await expect(portrait).toHaveText('JK')
  await expect(portrait.locator('img')).toHaveCount(0)
  await expect(portrait).toBeVisible()
})
