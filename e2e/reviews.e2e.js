import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

function ownReview(discussion) {
  return discussion.getByRole('article').filter({ hasText: 'Tumhara review' })
}

function teachingRating(discussion, stars) {
  return discussion.getByRole('group', { name: 'Teaching clarity' })
    .getByRole('button', { name: `${stars} out of 5`, exact: true })
}

async function postReview(page, comment) {
  await page.goto('/faculty/atul-gupta')
  await page.getByRole('button', { name: 'Overall review likho' }).click()
  const discussion = page.getByRole('region', { name: 'Overall review', exact: true })
  await discussion.getByRole('textbox', { name: 'Apna review likho' }).fill(comment)
  await discussion.getByText('Stars do · 7 fields', { exact: true }).click()
  await teachingRating(discussion, 4).click()
  await discussion.getByRole('button', { name: 'Review bhejo' }).click()
  await expect(ownReview(discussion).getByText(comment, { exact: true })).toBeVisible()
  return discussion
}

test('posts an overall review with a teaching rating', async ({ page }) => {
  const comment = `Clear explanations (${randomUUID()})`
  const discussion = await postReview(page, comment)

  await page.reload()
  const review = ownReview(discussion)
  await expect(review.getByText(comment, { exact: true })).toBeVisible()
  await expect(review.getByText('4.0', { exact: true })).toBeVisible()
})

test('edits the comment and rating on an existing review', async ({ page }) => {
  const comment = `Clear lectures (${randomUUID()})`
  const updatedComment = `${comment} and helpful worked examples.`
  const discussion = await postReview(page, comment)

  await page.reload()
  const commentBox = discussion.getByRole('textbox', { name: 'Apna review likho' })
  await expect(commentBox).toHaveValue(comment)
  await commentBox.fill(updatedComment)
  await discussion.getByText('Stars do · 7 fields', { exact: true }).click()
  await expect(teachingRating(discussion, 4)).toHaveAttribute('aria-pressed', 'true')
  await teachingRating(discussion, 5).click()
  await discussion.getByRole('button', { name: 'Update karo' }).click()
  await expect(ownReview(discussion).getByText(updatedComment, { exact: true })).toBeVisible()

  await page.reload()
  const review = ownReview(discussion)
  await expect(review.getByText(updatedComment, { exact: true })).toBeVisible()
  await expect(review.getByText('5.0', { exact: true })).toBeVisible()
  await expect(discussion.getByText(comment, { exact: true })).toHaveCount(0)
})

test('deletes a review after confirming the prompt', async ({ page }) => {
  const comment = `Useful practice problems (${randomUUID()})`
  const discussion = await postReview(page, comment)

  const remove = discussion.getByRole('button', { name: 'Iss prof par meri saari ratings aur comments hatao' })
  const [dialogType] = await Promise.all([
    page.waitForEvent('dialog').then(async dialog => {
      await dialog.accept()
      return dialog.type()
    }),
    remove.click(),
  ])
  expect(dialogType).toBe('confirm')
  await expect(page.getByText('Review delete ho gaya.', { exact: true })).toBeVisible()

  await page.reload()
  await expect(discussion.getByRole('button', { name: 'Review bhejo' })).toBeEnabled()
  await expect(discussion.getByRole('textbox', { name: 'Apna review likho' })).toHaveValue('')
  await expect(discussion.getByText(comment, { exact: true })).toHaveCount(0)
})
