// Expo's own Metro stack, not Hozo's Vite plugin, bundles this site, so the
// compiled DOM and Expo's CSS pipeline meet only here (#2815). Export it,
// serve the files as a static host would, and drive the pages in Chrome: a
// bundle that builds but throws on load, a stylesheet Expo dropped, or a
// control that lost its handler all build cleanly and fail only in a browser.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = path.join(root, 'dist/web')
const require = createRequire(import.meta.url)

const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath) {
  if (process.env.CI) throw new Error('the Expo Web check needs Chrome in CI')
  console.log('[expo-web] no browser; set CHROME_PATH to run locally')
  process.exit(0)
}

if (!process.argv.includes('--no-export')) {
  // CI=1 turns off Metro's file watcher, which an export does not need.
  execFileSync(
    process.execPath,
    [require.resolve('expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', 'dist/web'],
    { cwd: root, stdio: 'inherit', env: { ...process.env, CI: '1' } },
  )
}

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
}
// The export is a single-page app: every route is index.html, as a static
// host configured for client-side routing serves it.
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')
  let file = path.join(out, decodeURIComponent(url.pathname))
  if (!file.startsWith(out) || !existsSync(file) || statSync(file).isDirectory()) {
    file = path.join(out, 'index.html')
  }
  response.writeHead(200, {
    'content-type': types[path.extname(file)] ?? 'application/octet-stream',
  })
  response.end(readFileSync(file))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

const browser = await chromium.launch({ executablePath })
const failures = []
const warnings = []
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 900 } })
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(`console: ${message.text()}`)
    if (message.type() === 'warning') warnings.push(message.text())
  })
  page.on('pageerror', (error) => failures.push(`page: ${error.message}`))
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`)
  })

  // Hozo's links hand navigation to Expo Router.
  await page.goto(`${origin}/`)
  await page.getByRole('heading', { name: 'Hozo + Expo Router' }).waitFor()
  await page.getByRole('link', { name: 'Open details' }).click()
  await page.getByText('Expo Router accepted navigation from Hozo.').waitFor()
  assert.equal(new URL(page.url()).pathname, '/details')

  await page.goto(`${origin}/components`)
  const reverse = page.getByRole('button', { name: 'Reverse' })
  await reverse.waitFor()

  // Tailwind's stylesheet arrived through Expo: the row is a row.
  const [first, second] = await Promise.all([
    reverse.boundingBox(),
    page.getByRole('button', { name: 'Open dialog' }).boundingBox(),
  ])
  assert.equal(Math.round(first.y), Math.round(second.y), 'flex-row buttons share a line')
  assert.ok(second.x >= first.x + first.width, 'flex-row buttons sit side by side')

  const order = page.getByTestId('order')
  await reverse.click()
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="order"]')?.textContent ===
      'order Delta Charlie Bravo Alpha',
  )

  // A pointer drag on a handle reorders the list, once the rows have
  // finished moving to the reversed order.
  await page.waitForTimeout(800)
  const handle = await page.getByLabel('Move Delta').boundingBox()
  await page.mouse.move(handle.x + 10, handle.y + 10)
  await page.mouse.down()
  await page.mouse.move(handle.x + 10, handle.y + 70, { steps: 8 })
  await page.mouse.move(handle.x + 10, handle.y + 130, { steps: 8 })
  await page.mouse.up()
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="order"]')?.textContent?.startsWith('order Delta'),
  )
  console.log(`[expo-web] after the drag: ${await order.textContent()}`)

  // The dialog opens in the top layer and Escape closes it through onClose.
  await page.getByRole('button', { name: 'Open dialog' }).click()
  await page.locator('dialog[open]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor({ state: 'detached' })
  assert.equal(await page.getByTestId('closes').textContent(), 'closes 1')

  // On the Web the table is a whole semantic table (only Native windows its
  // rows), scrolling inside its maximum height.
  const table = page.getByRole('table', { name: 'Rows' })
  assert.equal(await table.getByRole('row').count(), 1001)
  const scroller = await table.evaluate((element) => {
    const box = element.parentElement
    return { height: box.clientHeight, scrolls: box.scrollHeight > box.clientHeight }
  })
  assert.ok(scroller.height <= 300 && scroller.scrolls, JSON.stringify(scroller))

  // @hozo/ui ships as source; Expo compiled it like the app's own files.
  assert.equal(await page.getByRole('button', { name: 'Disabled' }).isDisabled(), true)
} finally {
  await browser.close()
  server.close()
}

for (const warning of warnings) console.log(`[expo-web] warning: ${warning}`)
assert.deepEqual(failures, [], 'the exported site logged errors')
console.log('[expo-web] the exported site works in Chrome')
