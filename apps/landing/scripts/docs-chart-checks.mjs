import assert from 'node:assert/strict'

const chartsPath = '/hozo/docs/graphics-and-media/charts/'
const chartRole = '[aria-roledescription="chart"]'
const recipe = (page, name) => page.locator(`[data-chart-example="${name}.tsx"]`)

export async function checkDocsCharts(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 320, height: 900 }, colorScheme: 'dark' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await page.route('**/*', (route) =>
      route.request().url().startsWith(origin) ? route.continue() : route.abort(),
    )
    for (const suffix of ['', 'trends/', 'distributions/', 'composition/', 'customize/']) {
      await page.goto(origin + chartsPath + suffix)
      for (const preview of await page.locator('[data-chart-example]').all()) {
        await preview.scrollIntoViewIfNeeded()
        // SSR alone has a named group but no drawing for an auto-width chart.
        // Wait for the visible island to hydrate and measure before checking it.
        const plots = await preview.locator(chartRole).all()
        if (plots.length === 0) await preview.locator('svg path').first().waitFor()
        else for (const plot of plots) await plot.locator('svg').first().waitFor()
      }
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Charts ${suffix || 'overview'} overflows at 320px`,
      )
    }

    // The sync example must mount both charts in the same provider and update
    // the second tooltip without a second live-region announcement.
    const synced = recipe(page, 'LinkedCharts')
    await synced.getByRole('group', { name: 'Orders by month', exact: true }).press('End')
    const otherTooltip = synced
      .getByRole('group', { name: 'Wait time by month', exact: true })
      .locator('svg text[font-weight="bold"]')
      .filter({ hasText: /^Mar$/ })
    await otherTooltip.waitFor({ state: 'attached' })
    const live = await synced.locator('[aria-live="polite"]').allTextContents()
    assert.match(live[0], /Mar.*65/s)
    assert.equal(live[1], '')

    const brush = recipe(page, 'VisitWindow')
    const last = brush.getByRole('slider', { name: 'Last shown' })
    assert.equal(await last.getAttribute('aria-valuetext'), 'Thu')
    await last.press('ArrowRight')
    assert.equal(await last.getAttribute('aria-valuetext'), 'Fri')

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(origin + chartsPath)
    const revenue = recipe(page, 'MonthlyRevenue')
    const plot = revenue.locator(chartRole)
    await plot.scrollIntoViewIfNeeded()
    await plot.locator('svg').first().waitFor()
    await plot.press('Home')
    assert.match(await revenue.locator('[aria-live="polite"]').textContent(), /Jan.*120/s)
    assert.equal(await revenue.getByRole('table').count(), 1)
    assert.deepEqual(errors, [], 'Charts previews threw a browser error')
  } finally {
    await page.close()
  }
  console.log('Docs: all chart previews draw at 320px; keyboard, sync, range and table checks pass')
}
