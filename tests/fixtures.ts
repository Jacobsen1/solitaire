import { test as base, expect, type Locator, type Page } from '@playwright/test'

/**
 * The game shuffles with Math.random(). Tests replace it with a seeded PRNG
 * (mulberry32) before any app code runs, so every run gets the same deal.
 */
export const DEFAULT_SEED = 1337

export async function seedRandom(page: Page, seed: number) {
  await page.addInitScript((s: number) => {
    let a = s >>> 0
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }, seed)
}

const SUITS = ['♠︎', '♥︎', '♣︎', '♦︎'] // ♠︎ ♥︎ ♣︎ ♦︎
const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

type TestCard = {
  suit: string; value: string; numValue: number; discovered: boolean
  column: number; pos: number; isTop: boolean; isInGlobal: boolean
}
const slot = (overrides: Partial<TestCard> = {}): TestCard => ({
  suit: '', value: '', numValue: -1, discovered: false, column: -1, pos: -1, isTop: false, isInGlobal: false, ...overrides,
})

/**
 * A deal one move from winning: foundations 0-2 hold A..K of ♠︎ ♥︎ ♣︎, foundation 3
 * holds A..Q of ♦︎, and K♦︎ is the only card left, face up on tableau pile 0.
 */
export function nearWonDeal() {
  const foundation = (suitIdx: number, count: number) => [
    slot({ column: suitIdx, isTop: true }),
    ...VALUES.slice(0, count).map((value, i) =>
      slot({ suit: SUITS[suitIdx], value, numValue: i + 1, discovered: true, column: suitIdx, pos: i + 1, isTop: true })),
  ]
  const kingOfDiamonds = slot({ suit: SUITS[3], value: 'K', numValue: 13, discovered: true, column: 0, pos: 0 })
  return {
    startingDeck: [[kingOfDiamonds], [], [], [], [], [], []],
    splitDeck: [],
    topRightDeck: [foundation(0, 13), foundation(1, 13), foundation(2, 13), foundation(3, 12)],
  }
}

/** Starts the game with `deal` instead of a shuffled one (test-only hook, see firstDeal() in src/gameLogic.ts). */
export async function seedDeal(page: Page, deal: unknown) {
  await page.addInitScript((d) => {
    (window as unknown as { __SOLITAIRE_TEST_DEAL__: unknown }).__SOLITAIRE_TEST_DEAL__ = d
  }, deal)
}

export class Board {
  constructor(readonly page: Page) {}

  tableau(i: number): Locator {
    return this.page.getByTestId(`tableau-${i}`)
  }
  tableauCards(i: number): Locator {
    return this.tableau(i).getByTestId('card')
  }
  faceUp(i: number): Locator {
    return this.tableau(i).locator('[data-testid="card"][data-face-up="true"]')
  }
  /** The empty slot rendered at the bottom of every tableau pile (drop target for empty piles). */
  tableauSlot(i: number): Locator {
    return this.tableau(i).getByTestId('slot')
  }
  foundation(i: number): Locator {
    return this.page.getByTestId(`foundation-${i}`)
  }
  foundationSlot(i: number): Locator {
    return this.foundation(i).getByTestId('slot')
  }
  foundationCard(i: number): Locator {
    return this.foundation(i).getByTestId('card')
  }
  get stock(): Locator {
    return this.page.getByTestId('stock')
  }
  get waste(): Locator {
    return this.page.getByTestId('waste').getByTestId('card')
  }

  /** Click the stock `times` times. */
  async draw(times = 1) {
    for (let i = 0; i < times; i++) await this.stock.click()
  }

  /**
   * Drag like a person would: press, move in small steps, release. A plain `dragTo` is
   * instantaneous, which races the app's drag-start effect (it lifts the dragged cards
   * out of the pile while the drag is in progress).
   */
  async drag(source: Locator, target: Locator | { x: number; y: number }, opts: { sourceOffsetY?: number } = {}) {
    const [from, to] = await Promise.all([
      source.boundingBox(),
      'x' in target ? { ...target, width: 0, height: 0 } : target.boundingBox(),
    ])
    if (!from || !to) throw new Error('drag source/target is not visible')
    const page = this.page
    await page.mouse.move(from.x + from.width / 2, from.y + (opts.sourceOffsetY ?? from.height / 2))
    await page.mouse.down()
    await page.mouse.move(from.x + from.width / 2 + 10, from.y + 20, { steps: 5 })
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
    await page.mouse.up()
  }

  get moves(): Locator {
    return this.page.getByTestId('moves')
  }
  get timer(): Locator {
    return this.page.getByTestId('timer')
  }
  get winDialog(): Locator {
    return this.page.getByRole('dialog', { name: 'You won!' })
  }

  /** Labels such as "A♥︎" for the face-up cards in the waste. */
  wasteLabels(): Promise<string[]> {
    return this.waste.evaluateAll((els) => els.map((el) => `${el.dataset.value}${el.dataset.suit}`))
  }
}

type Fixtures = { board: Board; consoleErrors: string[] }

export const test = base.extend<Fixtures>({
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    await use(errors)
  },
  board: async ({ page, consoleErrors: _ }, use) => {
    await seedRandom(page, DEFAULT_SEED)
    await page.goto('./')
    const board = new Board(page)
    await expect(board.tableauCards(6)).toHaveCount(7)
    await use(board)
  },
})

export { expect }
