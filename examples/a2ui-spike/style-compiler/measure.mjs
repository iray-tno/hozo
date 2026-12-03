// #2524: the same Button, styled by the precomputed path (dist-precomputed) and by
// a style compiled in the browser (dist-on-device). Prints JSON.
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
}
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((f) => f && existsSync(f))

function serve(dir) {
  const server = createServer((req, res) => {
    const clean = (req.url || '/').split('?')[0]
    const file = path.join(dir, clean === '/' ? 'index.html' : clean)
    if (!file.startsWith(dir) || !existsSync(file)) return res.writeHead(404).end()
    res.setHeader('Content-Type', MIME[path.extname(file)] ?? 'application/octet-stream')
    res.end(readFileSync(file))
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

const browser = await chromium.launch({ executablePath, headless: true })
const look = async (page) => {
  // Off the button: a click leaves the pointer on it, and `hover:` wins.
  await page.mouse.move(0, 0)
  return lookNow(page)
}
const lookNow = (page) =>
  page.evaluate(async () => {
    // The button has `transition-colors`: read the settled value, not a frame of the fade.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await Promise.all(document.getAnimations().map((animation) => animation.finished))
    const el = document.querySelector('button')
    const s = getComputedStyle(el)
    return {
      background: s.backgroundColor,
      opacity: s.opacity,
      disabled: el.disabled,
      className: el.className,
    }
  })
const results = {}
for (const mode of ['precomputed', 'on-device']) {
  const server = await serve(path.join(here, `dist-${mode}`))
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__spike?.ready)
  const r = { enabled: await look(page) }
  await page.click('button')
  r.pressesWhenEnabled = await page.evaluate(() => window.__spike.presses)
  await page.evaluate(() => window.__spike.setDisabled(true))
  r.disabled = await look(page)
  await page.click('button', { force: true })
  r.pressesWhenDisabled = await page.evaluate(() => window.__spike.presses)
  await page.evaluate(() => window.__spike.setDisabled(false))
  r.reenabled = await look(page)
  if (mode === 'on-device') {
    await context.setOffline(true)
    r.offlineFetchFails = await page.evaluate(() =>
      fetch('./style-input.json').then(
        () => false,
        () => true,
      ),
    )
    r.offlineDiagnostics = await page.evaluate(() =>
      window.__spike.restyle(window.__spike.offlineClasses),
    )
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector('button')).backgroundColor !== 'rgb(124, 58, 237)',
    )
    r.offline = await look(page)
    for (let i = 0; i < 20; i++)
      await page.evaluate(() => window.__spike.restyle(window.__spike.offlineClasses))
    r.timings = await page.evaluate(() => window.__spike.timings)
    r.diagnostics = await page.evaluate(() => window.__spike.diagnostics)
  }
  results[mode] = r
  await context.close()
  server.close()
}
await browser.close()
console.log(JSON.stringify(results, null, 2))
