import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Runs in the "phone" project (Pixel 7: touch, 412px wide viewport). Tableau tops with
// DEFAULT_SEED: 2♣︎ 4♣︎ 9♠︎ 5♦︎ J♠︎ 2♦︎ 8♦︎; the first three draws end with A♦︎.

const center = async (locator: Locator) => {
  const box = await locator.boundingBox()
  if (!box) throw new Error('not visible')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** A finger drag (real touch events through the Chrome DevTools protocol), in small steps. */
async function touchDrag(page: Page, source: Locator, target: Locator, opts: { whileDragging?: () => Promise<void> } = {}) {
  const cdp = await page.context().newCDPSession(page)
  const from = await center(source)
  const to = await center(target)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y }] })
  await touch('touchStart', from)
  const steps = 12
  for (let i = 1; i <= steps; i++) {
    await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps })
  }
  await opts.whileDragging?.()
  await touch('touchEnd', to)
  await cdp.detach()
}

test('moves a card by dragging it with a finger, showing a drag preview', async ({ board, page }) => {
  // 4♣︎ (pile 1) onto 5♦︎ (pile 3)
  await touchDrag(page, board.tableauCards(1).last(), board.tableauCards(3).last(), {
    whileDragging: async () => {
      // the dragged card follows the finger at the size of the (zoomed out) cards on the board
      const preview = page.getByTestId('drag-preview').getByTestId('card')
      await expect(preview).toHaveAttribute('data-value', '4')
      const previewWidth = (await preview.boundingBox())!.width
      const boardCardWidth = (await board.tableauCards(0).last().boundingBox())!.width
      expect(previewWidth).toBeCloseTo(boardCardWidth, 0)
      expect(boardCardWidth).toBeLessThan(100)
    },
  })

  await expect(board.tableauCards(3)).toHaveCount(5)
  await expect(board.tableauCards(3).last()).toHaveAttribute('data-value', '4')
  await expect(board.tableauCards(1)).toHaveCount(1)
  await expect(board.faceUp(1)).toHaveCount(1)
  await expect(board.moves).toHaveText('1')
  await expect(page.getByTestId('drag-preview')).toHaveCount(0)
})

test('drags a card from the waste to a foundation by touch', async ({ board, page }) => {
  for (let i = 0; i < 3; i++) await board.stock.tap()
  await expect(board.waste.last()).toHaveAttribute('data-value', 'A')

  await touchDrag(page, board.waste.last(), board.foundationSlot(0), {
    whileDragging: () => expect(page.getByTestId('drag-preview').getByTestId('card')).toHaveAttribute('data-value', 'A'),
  })

  await expect(board.foundationCard(0)).toHaveAttribute('data-value', 'A')
  await expect(board.waste).toHaveCount(2)
})

test('double-tapping a card sends it to a foundation', async ({ board }) => {
  for (let i = 0; i < 3; i++) await board.stock.tap()
  await board.waste.last().tap()
  await board.waste.last().tap()

  await expect(board.foundationCard(0)).toHaveAttribute('data-value', 'A')
  await expect(board.waste).toHaveCount(2)
})

test('the whole board fits the phone screen without horizontal scrolling', async ({ board, page }) => {
  const viewportWidth = page.viewportSize()!.width
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(scrollWidth).toBeLessThanOrEqual(viewportWidth)

  for (const pile of [board.tableau(0), board.tableau(6), board.foundation(3), board.stock]) {
    const box = (await pile.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth)
  }
  // still one row of 7 piles
  const tops = await Promise.all(Array.from({ length: 7 }, async (_, i) => (await board.tableau(i).boundingBox())!.y))
  expect(new Set(tops).size).toBe(1)
})
