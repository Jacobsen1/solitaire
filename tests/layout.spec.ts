import { expect, test } from '@playwright/test'

// The board must lay out by the space it is given, not by the window width:
// in the game hub it sits in a container narrower than the viewport.

for (const containerWidth of ['100%', '1100px', '900px']) {
  test(`board keeps one row of 7 piles in a ${containerWidth} container`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('./')
    await page.addStyleTag({ content: `#root { width: ${containerWidth}; margin: 0 auto; }` })
    await expect(page.getByTestId('tableau-6')).toBeVisible()

    const tops = await Promise.all(
      Array.from({ length: 7 }, async (_, i) => (await page.getByTestId(`tableau-${i}`).boundingBox())!.y),
    )
    expect(new Set(tops).size).toBe(1)

    const stock = (await page.getByTestId('stock').boundingBox())!
    const waste = (await page.getByTestId('waste').boundingBox())!
    expect(waste.y).toBe(stock.y)
    expect(waste.x).toBeGreaterThan(stock.x)
  })
}
