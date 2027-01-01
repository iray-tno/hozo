// Verifies the /docs/guides/theme-gallery/ page in a real browser:
// - all six themes render with distinct computed accent colours;
// - toggling Light / Dark changes every preview stage's computed surface;
// - clicking "Copy timber.css" copies the exact CSS file to the clipboard.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(root, process.argv[2] ?? 'dist')
const executablePath = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((candidate) => candidate && existsSync(candidate))

if (!executablePath) {
  if (process.env.CI) throw new Error('Theme gallery: browser required in CI')
  console.log('Theme gallery: no browser found; skipped')
  process.exit(0)
}

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const server = createServer((req, res) => {
  const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(
    /^\/hozo\/?/,
    '',
  )
  let file = path.resolve(dist, relative || 'index.html')
  if (existsSync(file) && !path.extname(file)) file = path.join(file, 'index.html')
  if (!file.startsWith(`${dist}${path.sep}`) || !existsSync(file)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
})

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}/hozo`
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

const THEME_IDS = ['timber', 'forest', 'ocean', 'rose', 'graphite', 'dusk']
const pageErrors = []

async function checkGallery(prefix, darkLabel, copyLabel, confirmation) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.route('**/*', (route) =>
    route.request().url().startsWith(base) ? route.continue() : route.abort(),
  )
  await page.goto(`${base}${prefix}/docs/guides/theme-gallery/`, { waitUntil: 'networkidle' })

  const readPreviewColors = async () =>
    page.evaluate((ids) => {
      const result = {}
      for (const id of ids) {
        const stage = document.querySelector(`[data-theme-gallery-preview="${id}"]`)
        if (!stage) continue
        const screen = stage.firstElementChild
        const primary = Array.from(stage.querySelectorAll('button')).find(
          (btn) => btn.textContent?.trim() === 'Ship release',
        )
        result[id] = {
          scheme: stage.getAttribute('data-theme-gallery-scheme'),
          surface: screen ? getComputedStyle(screen).backgroundColor : '',
          accent: primary ? getComputedStyle(primary).backgroundColor : '',
        }
      }
      return result
    }, THEME_IDS)

  const light = await readPreviewColors()
  assert.deepEqual(Object.keys(light).sort(), [...THEME_IDS].sort())
  const lightAccents = new Set(Object.values(light).map((entry) => entry.accent))
  assert.equal(
    lightAccents.size,
    THEME_IDS.length,
    `expected 6 distinct light accent colours, got: ${JSON.stringify(light)}`,
  )

  await page.getByRole('radio', { name: darkLabel, exact: true }).click()
  const dark = await readPreviewColors()
  for (const id of THEME_IDS) {
    assert.equal(dark[id].scheme, 'dark', `${id} did not switch to dark scheme`)
    assert.notEqual(
      dark[id].surface,
      light[id].surface,
      `${id} surface colour did not change between light and dark`,
    )
    assert.notEqual(
      dark[id].accent,
      light[id].accent,
      `${id} accent colour did not change between light and dark`,
    )
  }

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__copiedThemeCss = text
        },
      },
    })
  })
  await page.getByRole('button', { name: copyLabel, exact: true }).click()
  await page.waitForFunction(() => typeof window.__copiedThemeCss === 'string')
  const copied = await page.evaluate(() => window.__copiedThemeCss)
  const expectedTimber = readFileSync(path.join(root, 'src', 'themes', 'timber.css'), 'utf8')
  assert.equal(
    copied.replaceAll('\r\n', '\n'),
    expectedTimber.replaceAll('\r\n', '\n'),
    'copied timber.css did not match src/themes/timber.css',
  )
  assert.equal(
    await page.locator('[data-theme-copy="timber"]').textContent(),
    confirmation,
    'copy button did not show confirmation label',
  )
  await page.close()
}

try {
  await checkGallery('', 'Dark', 'Copy timber.css', 'Copied timber.css')
  await checkGallery('/ja', 'ダーク', 'timber.css をコピー', 'timber.css をコピーしました')
  assert.deepEqual(pageErrors, [], `unexpected page errors: ${pageErrors.join('; ')}`)
  console.log('Theme gallery browser check passed (6 themes, light/dark toggle, clipboard copy)')
} finally {
  await browser.close()
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
}
