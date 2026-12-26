import assert from 'node:assert/strict'

export async function checkSearchList(page, origin) {
  await page.goto(`${origin}/iframe.html?id=screens-search-list--default&viewMode=story`)
  const search = page.getByRole('searchbox', { name: 'Search items' })
  const input = await search.elementHandle()
  const count = page.getByRole('status')
  const libraries = page.getByRole('button', { name: 'Library' })
  const clear = page.getByRole('button', { name: 'Clear Search items' })
  const check = async (message) => {
    assert.equal(await count.textContent(), message)
    assert.ok(await input.evaluate((node) => document.activeElement === node))
  }
  await search.focus()
  await check('4 results')
  assert.ok(
    await search.evaluate((node) => {
      const style = getComputedStyle(node.parentElement)
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2
    }),
  )
  await page.keyboard.type('g')
  await check('1 result')
  await page.keyboard.type('x')
  await check('0 results. Try another search.')
  assert.equal(await libraries.count(), 0)
  await page.keyboard.press('Escape')
  await check('4 results')
  await page.keyboard.type('lib')
  await check('2 results')
  await clear.click()
  await check('4 results')
  await page.keyboard.type('LIB')
  await check('2 results')
  assert.equal(await libraries.count(), 2)
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  assert.ok(await libraries.nth(1).evaluate((node) => node === document.activeElement))
  await page.keyboard.press('Enter')
  await page.getByText('Selected: south').waitFor()
  await libraries.first().click()
  await page.getByText('Selected: north').waitFor()
  console.log('[search-list] search focus, counts, clearing and selection by original ID passed')
}
