import { expect, test } from '@playwright/test'

test('opens the Kanban demo', async ({ page }) => {
  await page.goto('/kanban')
  await expect(
    page.getByRole('heading', { name: 'Kanban Board' }),
  ).toBeVisible()
})
