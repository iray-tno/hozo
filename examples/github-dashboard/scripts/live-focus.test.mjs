// Verifies Web keyboard focus stability and live-region announcement counts
// across async refreshes in the built GitHub dashboard export (#3246).
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  executablePath,
  launchCallerBrowser,
} from '../../storybook-demo/scripts/caller-composition-harness.mjs'

const distDir = fileURLToPath(new URL('../dist', import.meta.url))
const skip = !executablePath || !existsSync(path.join(distDir, 'index.html'))

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const pagesBasePath = '/hozo/dashboard/'

let browser
let server
let baseUrl

before(async () => {
  if (skip) return
  server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    const relative = pathname.startsWith(pagesBasePath)
      ? pathname.slice(pagesBasePath.length)
      : pathname.replace(/^\/+/, '')
    let file = path.join(distDir, decodeURIComponent(relative))
    if (!file.startsWith(distDir) || !existsSync(file) || statSync(file).isDirectory()) {
      file = path.join(distDir, 'index.html')
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/`
  browser = await launchCallerBrowser()
})

after(async () => {
  await browser?.close()
  if (server) await new Promise((resolve) => server.close(resolve))
})

const pr = (number, title) => ({
  number,
  title,
  draft: false,
  labels: [{ name: 'bug' }],
  head: { sha: `sha-${number}` },
})

const focused = (page) =>
  page.evaluate(() => {
    const at = document.activeElement
    if (!at || at === document.body) return 'BODY'
    return `${at.tagName.toLowerCase()}:${at.getAttribute('aria-label') ?? at.textContent?.trim()}`
  })

async function runRefreshScenario({ initial, next, focusTarget, expectedFocus, expectedCount }) {
  const page = await browser.newPage({ viewport: { width: 420, height: 800 } })
  page.setDefaultTimeout(10_000)
  try {
    let phase = 0
    let releaseRefresh
    await page.route('https://api.github.com/**', async (route) => {
      const reqUrl = route.request().url()
      if (reqUrl.includes('/actions/runs')) {
        return route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: { workflow_runs: [] },
        })
      }
      if (reqUrl.includes('/pulls?')) {
        const current = phase++
        if (current === 0) {
          return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: initial })
        }
        await new Promise((resolve) => {
          releaseRefresh = resolve
        })
        return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: next })
      }
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: [] })
    })

    await page.goto(baseUrl)
    await page.getByRole('link', { name: initial[0].title }).waitFor()

    // Count live-region text changes independently of focus moves.
    await page.evaluate(() => {
      window.__announcements = []
      const seen = new Map()
      const scan = () => {
        for (const el of document.querySelectorAll(
          '[role="status"], [role="alert"], [aria-live]',
        )) {
          const text = (el.textContent ?? '').trim()
          if (seen.get(el) !== text) {
            seen.set(el, text)
            if (text) window.__announcements.push(text)
          }
        }
      }
      scan()
      new MutationObserver(scan).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      })
    })
    await page.evaluate(() => {
      window.__announcements = []
    })

    await page.getByRole('button', { name: 'Refresh' }).click()
    await page.getByRole('status').getByText('Loading…').waitFor()
    await focusTarget(page)
    releaseRefresh()
    await page
      .getByRole('status')
      .getByText(`${expectedCount} of ${expectedCount} pull requests`)
      .waitFor()

    assert.equal(await focused(page), expectedFocus)
    const announcements = await page.evaluate(() => window.__announcements)
    assert.deepEqual(announcements, [
      'Loading…',
      `${expectedCount} of ${expectedCount} pull requests · latest 100 PR workflow runs`,
    ])
  } finally {
    await page.close()
  }
}

test('github-dashboard preserves focus across insert before focus and reorders', {
  skip,
}, async () => {
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two')],
    next: [pr(0, 'PR Zero'), pr(1, 'PR One'), pr(2, 'PR Two')],
    focusTarget: (p) => p.getByRole('link', { name: 'PR Two' }).focus(),
    expectedFocus: 'a:PR Two',
    expectedCount: 3,
  })
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two'), pr(3, 'PR Three')],
    next: [pr(3, 'PR Three'), pr(1, 'PR One'), pr(2, 'PR Two')],
    focusTarget: (p) => p.getByRole('link', { name: 'PR Two' }).focus(),
    expectedFocus: 'a:PR Two',
    expectedCount: 3,
  })
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two'), pr(3, 'PR Three')],
    next: [pr(2, 'PR Two'), pr(3, 'PR Three'), pr(1, 'PR One')],
    focusTarget: (p) => p.getByRole('link', { name: 'PR Two' }).focus(),
    expectedFocus: 'a:PR Two',
    expectedCount: 3,
  })
})

test('github-dashboard falls back deterministically when focused PR disappears or list empties', {
  skip,
}, async () => {
  // Focused middle PR removed -> next PR at the same slot.
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two'), pr(3, 'PR Three')],
    next: [pr(1, 'PR One'), pr(3, 'PR Three')],
    focusTarget: (p) => p.getByRole('link', { name: 'PR Two' }).focus(),
    expectedFocus: 'a:PR Three',
    expectedCount: 2,
  })
  // Focused last PR removed -> previous remaining PR.
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two')],
    next: [pr(1, 'PR One')],
    focusTarget: (p) => p.getByRole('link', { name: 'PR Two' }).focus(),
    expectedFocus: 'a:PR One',
    expectedCount: 1,
  })
  // Empty results -> Refresh button.
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two')],
    next: [],
    focusTarget: (p) => p.getByRole('link', { name: 'PR One' }).focus(),
    expectedFocus: 'button:Refresh',
    expectedCount: 0,
  })
})

test('github-dashboard never steals focus when the user moved elsewhere before refresh settles', {
  skip,
}, async () => {
  await runRefreshScenario({
    initial: [pr(1, 'PR One'), pr(2, 'PR Two')],
    next: [pr(9, 'PR Nine')],
    focusTarget: async (p) => {
      await p.getByRole('link', { name: 'PR Two' }).focus()
      await p.getByRole('button', { name: 'Open repository' }).focus()
    },
    expectedFocus: 'button:Open repository',
    expectedCount: 1,
  })
})
