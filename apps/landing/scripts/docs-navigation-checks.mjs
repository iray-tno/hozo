import assert from 'node:assert/strict'
import path from 'node:path'

// Just after srcDoc loads, Chromium can send the first pointer event to the
// iframe itself (#2720). Check hit testing inside the frame before clicking.
// Only repeat the movement: a second click could hide a lost message.
async function hoverSendButton(send) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await send.hover()
    if (await send.evaluate((button) => button.matches(':hover'))) return
  }
  assert.fail('WebView messaging: the pointer never reached Send ready inside the iframe')
}

export async function checkDocsNavigation(browser, origin, artifacts) {
  const docs = '/hozo/docs/'
  const graphics = `${docs}graphics-and-media/`
  const webview = `${graphics}webview/`
  const messaging = `${webview}messaging/`
  for (const width of [320, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    try {
      await page.route('**/*', (route) =>
        route.request().url().startsWith(origin) ? route.continue() : route.abort(),
      )
      await page.goto(origin + docs)
      const menu = page.locator('button[popovertarget="starlight__sidebar"]')
      const sidebar = page.locator('#starlight__sidebar')
      const specialistGroup = sidebar
        .locator('summary')
        .filter({ hasText: /^Graphics & Embedded Content$/ })
        .locator('..')
      assert.equal(await specialistGroup.getAttribute('open'), null)
      assert.equal(await page.getByRole('navigation', { name: 'Breadcrumb' }).count(), 0)
      if (width === 320) await menu.click()
      const buttons = sidebar.locator('summary').filter({ hasText: /^Buttons and menus$/ })
      assert.equal(await buttons.locator('..').getAttribute('open'), null)
      await buttons.click()
      await sidebar.getByRole('link', { name: 'Button', exact: true }).click()
      await page.waitForURL(`${origin}${docs}components/button/`)
      assert.equal(await page.locator('h1#_top').textContent(), 'Button')
      assert.equal(
        await specialistGroup.getAttribute('open'),
        null,
        'Button must not open graphics',
      )

      if (width === 1280) {
        // Deep pages must remain discoverable even while their group is closed.
        await page.getByRole('button', { name: 'Search', exact: true }).click()
        const search = page.getByRole('dialog', { name: 'Search' })
        await search.locator('input').fill('WebView messaging')
        await search.locator(`a[href="${messaging}"]`).first().click()
        await page.waitForURL(origin + messaging)
      } else {
        // A direct visit must also work, without any prior menu state.
        await page.goto(origin + messaging)
      }
      assert.notEqual(await specialistGroup.getAttribute('open'), null)
      assert.equal(
        await sidebar.locator(`a[href="${messaging}"]`).getAttribute('aria-current'),
        'page',
      )
      const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' })
      assert.deepEqual(
        await breadcrumb.locator('a').evaluateAll((links) => links.map((link) => link.pathname)),
        [docs, graphics, webview],
      )
      assert.equal(await breadcrumb.locator('[aria-current="page"]').textContent(), 'Messaging')
      assert.equal(await page.locator('h1#_top').textContent(), 'WebView messaging')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await breadcrumb.screenshot({ path: path.join(artifacts, `breadcrumb-${width}.png`) })
      await page.locator('iframe[title="Embedded help panel"]').scrollIntoViewIfNeeded()
      const send = page
        .frameLocator('iframe[title="Embedded help panel"]')
        .getByRole('button', { name: 'Send ready' })
      const received = page.getByRole('status').filter({ hasText: 'Host received:' })
      assert.equal(await received.textContent(), 'Host received: no messages yet')
      await hoverSendButton(send)
      await send.click()
      await received.filter({ hasText: /^Host received: 1 ready$/ }).waitFor()
      await send.click()
      await received.filter({ hasText: /^Host received: 2 ready$/ }).waitFor()
      await breadcrumb.getByRole('link', { name: 'WebView', exact: true }).press('Enter')
      await page.waitForURL(origin + webview)
      await page.locator('iframe[title="Help centre"]').scrollIntoViewIfNeeded()
      const help = page.frameLocator('iframe[title="Help centre"]')
      await help.getByText('Where are my saved items?', { exact: true }).click()
      await help.getByText('Open Saved in the app to find your bookmarks.').waitFor()
      await page
        .getByRole('main')
        .getByRole('link', { name: 'WebView messaging', exact: true })
        .press('Enter')
      await page.waitForURL(origin + messaging)
      await breadcrumb.getByRole('link', { name: 'Graphics & Embedded Content' }).click()
      await page.waitForURL(origin + graphics)
      await page.getByRole('main').getByRole('link', { name: 'SVG', exact: true }).click()
      await page.waitForURL(`${origin}${graphics}svg/`)
      if (width === 1280) {
        await page.goto(origin + docs)
        const main = page.getByRole('main')
        const concepts = `${origin}${docs}concepts/`
        await main.getByRole('link', { name: 'Architecture', exact: true }).click()
        await page.waitForURL(`${concepts}architecture/`)
        await main.getByRole('link', { name: 'RFCs', exact: true }).click()
        await page.waitForURL(`${concepts}rfcs/`)
        assert.equal(
          await main.getByRole('link', { name: 'RFC index', exact: true }).getAttribute('href'),
          'https://github.com/iray-tno/hozo/blob/main/docs/rfcs/README.md',
        )
        await main.getByRole('link', { name: 'design decision', exact: true }).click()
        await page.waitForURL(`${concepts}decisions/`)
      }
    } finally {
      await page.close()
    }
  }
  console.log(
    'Docs: navigation, live WebView and its bridge pass at 320/1280px; architecture leads to RFCs and decisions',
  )
}
