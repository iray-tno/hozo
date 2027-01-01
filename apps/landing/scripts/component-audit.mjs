import assert from 'node:assert/strict'
import { observePageRequests } from '../../../scripts/browser-audit-diagnostics.mjs'

export async function auditComponentPage(page, { name, url, exercise }) {
  // The audited build is a production build, so it carries the site's
  // analytics tags. A component audit judges the components, not the network
  // to a third party: its requests are answered empty, here, rather than
  // sent. Sending them recorded a visit per audited page, and one dropped
  // POST to Google Analytics failed the audit on radio-group (#1872).
  // Answered rather than aborted, because an aborted script is itself a
  // console error, and those fail the audit too. It stays for the page's
  // life: a beacon still in flight when the audit returns would otherwise
  // leave the browser after all.
  const origin = new URL(url).origin
  const offline = (route) =>
    new URL(route.request().url()).origin === origin
      ? route.fallback()
      : route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
  await page.route('**/*', offline)
  const requests = observePageRequests(page)
  const errors = []
  const onError = (error) => errors.push(String(error))
  const onConsole = (message) => {
    if (message.type() === 'error') errors.push(message.text())
  }
  page.on('pageerror', onError)
  page.on('console', onConsole)
  try {
    await page.goto(url, { waitUntil: 'networkidle' })
    // The island is `display: contents`, and Playwright judges its
    // visibility by its first child, which for some previews is the
    // `<style>` of the View base. Scroll to the first child that renders.
    await page.locator('astro-island > :not(style)').first().scrollIntoViewIfNeeded()
    await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'))
    // `networkidle` says the responses arrived, not that the page applied
    // them, and an exercise may measure layout first thing (#3285). A sheet
    // that never applies fails here, and the diagnostics name it.
    await page.waitForFunction(() =>
      [...document.querySelectorAll('link[rel="stylesheet"]')].every((link) => link.sheet),
    )
    await exercise(page)
    assert.deepEqual(errors, [], `${name}: the page logged errors`)
    return { name, url, status: 'passed' }
  } catch (error) {
    // Snapshot before closing the page; close-induced cancellations describe
    // cleanup rather than the failure that stopped the audit.
    const failure = error instanceof Error ? error : new Error(String(error), { cause: error })
    // An exercise can attach what its page looked like when it gave up
    // (`failure.diagnostics.state`); it is kept beside the page's own.
    failure.diagnostics = {
      ...failure.diagnostics,
      name,
      url,
      consoleErrors: [...errors],
      requests: requests.snapshot(),
      // Most exercises end in a wait on focus or on a popup. A timeout says
      // only that the wait ran out; these say what the page held instead
      // (#2708).
      page: await pageState(page),
    }
    throw failure
  } finally {
    requests.stop()
    page.off('pageerror', onError)
    page.off('console', onConsole)
  }
}

/** Where focus is, which popups are open and which stylesheets have no effect, when an audit gives up. */
async function pageState(page) {
  try {
    return await page.evaluate(() => {
      const describe = (node) =>
        node
          ? {
              tag: node.tagName.toLowerCase(),
              role: node.getAttribute('role'),
              name: node.getAttribute('aria-label') ?? node.textContent?.trim().slice(0, 80),
            }
          : null
      const active = document.activeElement
      const links = [...document.querySelectorAll('link[rel="stylesheet"]')]
      // Another origin's rules cannot be read, which is not the same as none.
      const isEmpty = (link) => {
        try {
          return link.sheet?.cssRules.length === 0
        } catch {
          return false
        }
      }
      return {
        focus: active === document.body ? 'body' : describe(active),
        popups: [
          ...document.querySelectorAll(
            '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="tooltip"]',
          ),
        ].map(describe),
        stylesheets: {
          unapplied: links.filter((link) => !link.sheet).map((link) => link.href),
          empty: links.filter(isEmpty).map((link) => link.href),
        },
      }
    })
  } catch (error) {
    return { unavailable: String(error) }
  }
}
