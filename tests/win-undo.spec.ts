import type { Page } from '@playwright/test'
import { Board, expect, nearWonDeal, seedDeal, test } from './fixtures'

// With DEFAULT_SEED (see solitaire.spec.ts): tableau tops 2♣︎ 4♣︎ 9♠︎ 5♦︎ J♠︎ 2♦︎ 8♦︎,
// stock draws [10♦︎ Q♦︎ K♦︎] [4♦︎ 7♦︎ 9♦︎] [J♣︎ Q♣︎ A♦︎] ...

async function openNearWon(page: Page) {
  await seedDeal(page, nearWonDeal())
  await page.goto('./')
  const board = new Board(page)
  await expect(board.tableauCards(0)).toHaveCount(1)
  return board
}

const SCORES_KEY = 'game-hub:highscore:solitaire'

test.describe('Undo', () => {
  test('the Undo button restores the board before the last move', async ({ board, page }) => {
    const undo = page.getByRole('button', { name: 'Undo' })
    await expect(undo).toBeDisabled()

    // pile 2 → pile 3 reveals pile 2's next card
    await board.drag(board.tableauCards(2).last(), board.tableauCards(3).last())
    await expect(board.tableauCards(3)).toHaveCount(5)
    await expect(board.moves).toHaveText('1')

    await undo.click()

    await expect(board.tableauCards(2)).toHaveCount(3)
    await expect(board.faceUp(2)).toHaveCount(1)
    await expect(board.tableauCards(2).last()).toHaveAttribute('data-value', '9')
    await expect(board.tableauCards(3)).toHaveCount(4)
    await expect(board.moves).toHaveText('0')
    await expect(undo).toBeDisabled()
  })

  test('Ctrl+Z undoes stock draws one at a time', async ({ board, page }) => {
    await board.draw(2)
    await expect(board.waste.last()).toHaveAttribute('data-value', '9')

    await page.keyboard.press('Control+z')
    await expect(board.waste.last()).toHaveAttribute('data-value', 'K')
    await page.keyboard.press('Control+z')
    await expect(board.waste).toHaveCount(0)
    await expect(board.moves).toHaveText('0')
  })

  test('undo puts a card moved to a foundation back on the waste', async ({ board, page }) => {
    await board.draw(3)
    await board.drag(board.waste.last(), board.foundationSlot(0))
    await expect(board.foundationCard(0)).toHaveAttribute('data-value', 'A')

    await page.getByRole('button', { name: 'Undo' }).click()

    await expect(board.foundationCard(0)).toHaveCount(0)
    await expect(board.waste).toHaveCount(3)
    await expect(board.waste.last()).toHaveAttribute('data-value', 'A')
  })
})

test.describe('Double-click to foundation', () => {
  test('double-clicking an ace moves it to a foundation, then its 2 follows', async ({ board }) => {
    await board.draw(3)
    await board.waste.last().dblclick()

    await expect(board.foundationCard(0)).toHaveAttribute('data-value', 'A')
    await expect(board.foundationCard(0)).toHaveAttribute('data-suit', '♦︎')
    await expect(board.waste).toHaveCount(2)

    // 2♦︎ is on top of tableau pile 5
    await board.tableauCards(5).last().dblclick()
    await expect(board.foundationCard(0)).toHaveAttribute('data-value', '2')
    await expect(board.tableauCards(5)).toHaveCount(5)
    await expect(board.tableauCards(5).last()).toHaveAttribute('data-face-up', 'true')
    await expect(board.moves).toHaveText('5') // 3 draws + 2 foundation moves
  })

  test('double-clicking a card with no valid foundation does nothing', async ({ board }) => {
    await board.tableauCards(0).last().dblclick() // 2♣︎, no A♣︎ yet
    await expect(board.tableauCards(0)).toHaveCount(1)
    for (let i = 0; i < 4; i++) await expect(board.foundationCard(i)).toHaveCount(0)
    await expect(board.moves).toHaveText('0')
  })
})

test.describe('New game', () => {
  test('re-deals the board and resets the counters', async ({ board, page }) => {
    const tops = () =>
      Promise.all(Array.from({ length: 7 }, (_, i) =>
        board.tableauCards(i).last().evaluate((el) => `${el.dataset.value}${el.dataset.suit}`)))
    const before = await tops()
    await board.drag(board.tableauCards(0).last(), board.tableauCards(1).last())
    await board.draw()
    await expect(board.moves).toHaveText('2')

    await page.getByRole('button', { name: 'New game' }).click()

    await expect(board.moves).toHaveText('0')
    await expect(board.waste).toHaveCount(0)
    for (let i = 0; i < 7; i++) {
      await expect(board.tableauCards(i)).toHaveCount(i + 1)
      await expect(board.faceUp(i)).toHaveCount(1)
    }
    expect(await tops()).not.toEqual(before)
    await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  })
})

test.describe('Timer', () => {
  test('counts up while playing', async ({ board }) => {
    await expect(board.timer).toHaveText('0:00')
    await expect(board.timer).toHaveText('0:01', { timeout: 3000 })
  })
})

test.describe('Winning', () => {
  test('no win dialog while the game is in progress', async ({ board }) => {
    await expect(board.moves).toHaveText('0')
    await expect(board.winDialog).toHaveCount(0)
  })

  test('completing the last foundation shows the win dialog with time and moves', async ({ page }) => {
    const board = await openNearWon(page)
    await expect(board.winDialog).toHaveCount(0)

    await board.drag(board.tableauCards(0).last(), board.foundationCard(3))

    await expect(board.winDialog).toBeVisible()
    await expect(board.winDialog.getByTestId('win-moves')).toHaveText('1')
    await expect(board.winDialog.getByTestId('win-time')).toHaveText(/^\d+:\d\d$/)
    // the clock stops
    const time = await board.timer.textContent()
    await page.waitForTimeout(1200)
    await expect(board.timer).toHaveText(time!)
  })

  test('a saved score persists across reloads, and the name is remembered', async ({ page }) => {
    let board = await openNearWon(page)
    await board.tableauCards(0).last().dblclick()
    await expect(board.winDialog).toBeVisible()

    await board.winDialog.getByLabel('Name').fill('Ada')
    await board.winDialog.getByRole('button', { name: 'Save score' }).click()
    await expect(board.winDialog.getByTestId('highscores').getByRole('listitem')).toHaveCount(1)
    await expect(board.winDialog.getByTestId('highscores')).toContainText('Ada')
    await expect(board.winDialog.getByRole('button', { name: 'Save score' })).toBeDisabled()

    await page.reload()
    board = new Board(page)
    await board.tableauCards(0).last().dblclick()
    await expect(board.winDialog).toBeVisible()
    await expect(board.winDialog.getByLabel('Name')).toHaveValue('Ada')
    await expect(board.winDialog.getByTestId('highscores')).toContainText('Ada')
  })

  test('the top-10 list shows the ten fastest times, fastest first', async ({ page }) => {
    await page.addInitScript((key) => {
      const scores = Array.from({ length: 12 }, (_, i) => ({
        name: `P${i}`, value: (12 - i) * 100, date: '2026-01-01T00:00:00.000Z',
      }))
      localStorage.setItem(key, JSON.stringify(scores))
    }, SCORES_KEY)
    const board = await openNearWon(page)
    await board.tableauCards(0).last().dblclick()

    const items = board.winDialog.getByTestId('highscores').getByRole('listitem')
    await expect(items).toHaveCount(10)
    await expect(items.first()).toContainText('P11')
    await expect(items.last()).toContainText('P2')
  })

  test('New game from the win dialog starts a fresh deal', async ({ page }) => {
    const board = await openNearWon(page)
    await board.tableauCards(0).last().dblclick()
    await board.winDialog.getByRole('button', { name: 'New game' }).click()

    await expect(board.winDialog).toHaveCount(0)
    await expect(page.locator('[data-testid^="tableau-"] [data-testid="card"]')).toHaveCount(28)
    await expect(board.moves).toHaveText('0')
  })
})

test.describe('Review regressions', () => {
  test('Ctrl+Shift+Z (redo) does not undo a move', async ({ board, page }) => {
    await board.draw()
    await page.keyboard.press('Control+Shift+Z')
    await expect(board.moves).toHaveText('1')
    await expect(board.waste).toHaveCount(3)
  })

  test('Ctrl+Z in a textarea outside the game does not undo a move', async ({ board, page }) => {
    await board.draw()
    await page.evaluate(() => document.body.appendChild(document.createElement('textarea')))
    await page.locator('textarea').fill('hello')
    await page.locator('textarea').press('Control+z')
    await expect(board.moves).toHaveText('1')
  })

  test('a failed save can be retried and says it failed', async ({ page }) => {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.startsWith('game-hub:highscore:')) throw new DOMException('full', 'QuotaExceededError')
        return setItem.call(this, key, value)
      }
    })
    const board = await openNearWon(page)
    await board.tableauCards(0).last().dblclick()
    await board.winDialog.getByLabel('Name').fill('Ada')
    await board.winDialog.getByRole('button', { name: 'Save score' }).click()

    await expect(board.winDialog.getByRole('alert')).toContainText('could not be saved')
    await expect(board.winDialog.getByRole('button', { name: 'Save score' })).toBeEnabled()
  })

  test('the timer never shows a bogus time before the deal', async ({ page }) => {
    await page.addInitScript(() => {
      const seen: string[] = ((window as unknown as { __timerTexts: string[] }).__timerTexts = [])
      new MutationObserver(() => {
        const t = document.querySelector('[data-testid="timer"]')?.textContent
        if (t && seen[seen.length - 1] !== t) seen.push(t)
      }).observe(document, { subtree: true, childList: true, characterData: true })
    })
    const board = await openNearWon(page)
    await expect(board.timer).toHaveText(/\d/)
    const seen = await page.evaluate(() => (window as unknown as { __timerTexts: string[] }).__timerTexts)
    expect(seen.filter((t) => !/^0:0\d$/.test(t))).toEqual([])
  })
})
