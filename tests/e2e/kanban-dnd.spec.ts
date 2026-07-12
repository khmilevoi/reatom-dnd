import { expect, test, type Locator, type Page } from '@playwright/test'

async function dragToLocator(page: Page, source: Locator, target: Locator) {
  await expect(source).toBeVisible()
  await expect(target).toBeVisible()

  const sourceBox = await source.boundingBox()
  const targetBox = await target.boundingBox()

  if (!sourceBox || !targetBox) {
    throw new Error('Drag source and target must have bounding boxes')
  }

  const startX = sourceBox.x + sourceBox.width / 2
  const startY = sourceBox.y + sourceBox.height / 2
  const endX = targetBox.x + targetBox.width / 2
  const endY = targetBox.y + targetBox.height / 2

  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(
    startX + (endX - startX) / 3,
    startY + (endY - startY) / 3,
    { steps: 4 },
  )
  await page.mouse.move(
    startX + (endX - startX) * (2 / 3),
    startY + (endY - startY) * (2 / 3),
    { steps: 4 },
  )
  await page.mouse.move(endX, endY, { steps: 4 })
  await page.mouse.up()
}

function columnTitles(page: Page) {
  return page.locator('[data-testid^="kanban-column-title-"]')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/kanban')
})

test('moves a card from To Do to In Progress', async ({ page }) => {
  const todoCards = page.getByTestId('kanban-card-list-todo')
  const inProgressCards = page.getByTestId('kanban-card-list-in-progress')

  await dragToLocator(
    page,
    page.getByTestId('kanban-card-card-1'),
    inProgressCards,
  )

  await expect(todoCards).not.toContainText('Design system components')
  await expect(inProgressCards).toContainText('Design system components')
  await expect(page.getByTestId('kanban-column-count-todo')).toHaveText('1')
  await expect(page.getByTestId('kanban-column-count-in-progress')).toHaveText('3')
})

test('moves the only Done card to To Do and shows Done empty state', async ({ page }) => {
  const todoCards = page.getByTestId('kanban-card-list-todo')
  const doneCards = page.getByTestId('kanban-card-list-done')

  await dragToLocator(
    page,
    page.getByTestId('kanban-card-card-5'),
    todoCards,
  )

  await expect(todoCards).toContainText('Project setup')
  await expect(doneCards).not.toContainText('Project setup')
  await expect(page.getByTestId('kanban-empty-state-done')).toHaveText(
    'Drop cards here',
  )
  await expect(page.getByTestId('kanban-column-count-todo')).toHaveText('3')
  await expect(page.getByTestId('kanban-column-count-done')).toHaveText('0')
})

test('moves Done to the beginning of the board', async ({ page }) => {
  await dragToLocator(
    page,
    page.getByTestId('kanban-column-header-done'),
    page.getByTestId('kanban-column-drop-zone-start'),
  )

  await expect(columnTitles(page)).toHaveText(['Done', 'To Do', 'In Progress'])
})

test('moves To Do after Done at the end of the board', async ({ page }) => {
  await dragToLocator(
    page,
    page.getByTestId('kanban-column-header-todo'),
    page.getByTestId('kanban-column-drop-zone-after-done'),
  )

  await expect(columnTitles(page)).toHaveText(['In Progress', 'Done', 'To Do'])
})
