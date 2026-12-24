import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('opens a faculty result by keyboard and restores the directory filters', async ({ page }) => {
  await page.goto('/')
  const department = page.getByRole('button', { name: /^CSE\b/ })
  const search = page.getByRole('combobox', { name: 'Search by professor name, code or branch' })
  await department.click()
  await search.fill('atlu gupta')
  await expect(page).toHaveURL(/\?department=cse&q=atlu\+gupta$/)
  const option = page.getByRole('option', { name: /Atul Gupta/ })
  await expect(option).toBeVisible()
  await search.press('ArrowDown')
  await expect(option).toHaveAttribute('aria-selected', 'true')
  await search.press('Enter')

  await expect(page).toHaveURL(/\/faculty\/atul-gupta$/)
  await expect(page.getByRole('heading', { name: /Atul Gupta/, level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Overall review', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Saare profs', exact: true }).click()
  await expect(search).toHaveValue('atlu gupta')
  await expect(department).toHaveAttribute('aria-pressed', 'true')
})

test('shows a text-only review in My Reviews and anonymously to other visitors', async ({ page, browser, baseURL }) => {
  const comment = `Helpful feedback on prototypes (${randomUUID()})`
  const profilePath = '/faculty/amrita-bhattacharjee'
  await page.goto(profilePath)
  const discussion = page.getByRole('region', { name: 'Overall review', exact: true })
  await discussion.getByRole('textbox', { name: 'Apna review likho' }).fill(comment)
  await discussion.getByRole('button', { name: 'Review bhejo' }).click()
  const posted = discussion.getByRole('article').filter({ hasText: comment })
  await expect(posted.getByText('Tumhara review', { exact: true })).toBeVisible()
  await expect(page.getByText('0 ratings', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Saare profs', exact: true }).click()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Mere reviews' }).click()
  await expect(page.getByRole('article').filter({ hasText: comment })).toBeVisible()

  const visitor = await browser.newContext({ baseURL })
  try {
    const publicPage = await visitor.newPage()
    await publicPage.goto(profilePath)
    const publicReview = publicPage.getByRole('article').filter({ hasText: comment })
    await expect(publicReview.getByText('Anonymous', { exact: true })).toBeVisible()
    await expect(publicPage.getByRole('button', { name: /meri saari ratings aur comments hatao/ })).toHaveCount(0)
    await publicPage.goto('/my-reviews')
    await expect(publicPage.getByRole('heading', { name: 'Abhi tak koi review nahi' })).toBeVisible()
  } finally {
    await visitor.close()
  }
})

test('validates a category rating and shows it on the leaderboard', async ({ page }) => {
  const comment = `Worked examples made the concepts clear (${randomUUID()})`
  await page.goto('/faculty/ayan-seal')
  const category = page.getByRole('group', { name: 'Review category' }).getByRole('button', { name: /Teaching clarity/ })
  const discussion = page.getByRole('region', { name: 'Teaching clarity', exact: true })
  await category.click()
  await discussion.getByRole('textbox', { name: 'Teaching clarity par comment' }).fill(comment)
  await discussion.getByRole('button', { name: 'Rating bhejo' }).click()
  await expect(discussion.getByRole('alert')).toHaveText('Pehle 1 se 5 stars chuno.')
  await discussion.getByRole('button', { name: '5 out of 5', exact: true }).click()
  await discussion.getByRole('button', { name: 'Rating bhejo' }).click()
  const review = discussion.getByRole('article').filter({ hasText: comment })
  await expect(review.getByText('5.0', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Saare profs', exact: true }).click()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Leaderboard' }).click()
  const rankedFaculty = page.getByRole('link', { name: /Ayan Seal/ })
  await expect(rankedFaculty.getByText('5.0', { exact: true })).toBeVisible()
  await rankedFaculty.click()
  await category.click()
  await expect(review).toBeVisible()
  await expect(discussion.getByRole('button', { name: '5 out of 5', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
