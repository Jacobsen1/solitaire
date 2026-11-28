import type { Page } from '@playwright/test'
import { Board, expect, nearWonDeal, seedDeal, seedRandom, test } from './fixtures'

// The hub's daily challenge: with ctx.daily ({ date, seed }) the deal comes from a PRNG
// seeded with it, so everyone gets the same deal that day. The standalone page takes a
// daily from window.__gameHubDaily, which is how these tests inject one.

type Daily = { date: string; seed: number }
const DAILY: Daily = { date: '2026-11-28', seed: 20261128 }
const OTHER_DAY: Daily = { date: '2026-11-29', seed: 20261129 }
const SCORES_KEY = 'game-hub:highscore:solitaire'

async function injectDaily(page: Page, daily: unknown) {
  await page.addInitScript((daily) => {
    ;(window as unknown as { __gameHubDaily: unknown }).__gameHubDaily = daily
  }, daily)
}

/** Opens the game, with Math.random seeded by `randomSeed` so only the daily can make two deals equal. */
async function open(page: Page, daily: Daily | undefined, randomSeed: number) {
  await seedRandom(page, randomSeed)
  if (daily) await injectDaily(page, daily)
  await page.goto('./')
  const board = new Board(page)
  await expect(board.tableauCards(6)).toHaveCount(7)
  return board
}

/** The face-up tableau cards and the first stock draw, e.g. ["2♣︎", ..., "10♦︎", ...]. */
async function dealOf(board: Board) {
  const tops = await board.page
    .locator('[data-testid^="tableau-"] [data-testid="card"][data-face-up="true"]')
    .evaluateAll((els) => els.map((el) => `${(el as HTMLElement).dataset.value}${(el as HTMLElement).dataset.suit}`))
  await board.draw()
  return [...tops, ...(await board.wasteLabels())]
}

test('the same daily deals the same cards on every load', async ({ browser }) => {
  const deals = []
  for (const randomSeed of [1, 2]) {
    const page = await browser.newPage()
    deals.push(await dealOf(await open(page, DAILY, randomSeed)))
    await page.close()
  }
  expect(deals[0]).toHaveLength(10)
  expect(deals[0]).toEqual(deals[1])
})

test('another day deals other cards', async ({ page }) => {
  const today = await dealOf(await open(page, DAILY, 1))
  const other = await page.context().newPage()
  expect(await dealOf(await open(other, OTHER_DAY, 1))).not.toEqual(today)
})

test('New game in a daily deals the same daily cards again', async ({ page }) => {
  const board = await open(page, DAILY, 1)
  const first = await dealOf(board)
  await page.getByRole('button', { name: 'New game' }).click()
  await expect(board.waste).toHaveCount(0)
  expect(await dealOf(board)).toEqual(first)
})

test('a daily shows a badge with its date; a normal game does not', async ({ page }) => {
  await open(page, DAILY, 1)
  await expect(page.getByTestId('daily-badge')).toHaveText('Daily 2026-11-28')
  const normal = await page.context().newPage()
  await open(normal, undefined, 1)
  await expect(normal.getByTestId('daily-badge')).toHaveCount(0)
})

test('a daily win is saved with the daily variant and listed apart from the normal scores', async ({ page }) => {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, JSON.stringify([{ name: 'Normal', value: 60, date: '2026-11-27T12:00:00.000Z' }]))
  }, SCORES_KEY)
  await injectDaily(page, DAILY)
  await seedDeal(page, nearWonDeal()) // the test deal still wins over the daily deal
  await page.goto('./')
  const board = new Board(page)
  await board.tableauCards(0).last().dblclick()
  await expect(board.winDialog).toBeVisible()
  await expect(board.winDialog.getByText('No scores yet.')).toBeVisible() // the normal score is not a daily one

  await board.winDialog.getByLabel('Name').fill('Ada')
  await board.winDialog.getByRole('button', { name: 'Save score' }).click()
  await expect(board.winDialog.getByTestId('highscores').getByRole('listitem')).toHaveText([/^Ada/])
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SCORES_KEY)
  expect(stored).toEqual([
    expect.objectContaining({ name: 'Normal' }),
    expect.objectContaining({ name: 'Ada', variant: 'daily-2026-11-28' }),
  ])
})

test("a normal win's top list leaves out the daily scores", async ({ page }) => {
  await page.addInitScript((key) => {
    const daily = { name: 'Daily', value: 60, variant: 'daily-2026-11-28', date: '2026-11-28T12:00:00.000Z' }
    localStorage.setItem(key, JSON.stringify([daily]))
  }, SCORES_KEY)
  await seedDeal(page, nearWonDeal())
  await page.goto('./')
  const board = new Board(page)
  await board.tableauCards(0).last().dblclick()
  await expect(board.winDialog.getByText('No scores yet.')).toBeVisible()
})

test('a malformed ctx.daily is ignored', async ({ page }) => {
  await injectDaily(page, { date: '2026-11-28', seed: 'x' })
  await open(page, undefined, 1)
  await expect(page.getByTestId('daily-badge')).toHaveCount(0)
})

test('a ctx.daily with a date that is not YYYY-MM-DD is ignored', async ({ page }) => {
  await injectDaily(page, { date: '', seed: 5 })
  await open(page, undefined, 1)
  await expect(page.getByTestId('daily-badge')).toHaveCount(0)
})
