// The Kumiko study on the /three/ page, in a real browser: what the scene's own
// tests cannot see. That it is drawn at all, fits a phone, answers a press and
// the keyboard, and stops drawing when nobody is looking. How the panel moves is
// tested in `examples/three-kumiko`; Kumimono, on the same page, has its own
// check.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const dist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  process.argv[2] ?? 'dist',
)
const executablePath = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath) {
  if (process.env.CI) throw new Error('Three: browser required in CI')
  console.log('Three: no browser found; skipped')
  process.exit(0)
}
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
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
const origin = `http://127.0.0.1:${server.address().port}/hozo/`
const args = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
// Software WebGL on a loaded runner has drawn a frame a second, and a frame
// carries at most a tenth of a second of motion.
const SLOW = { timeout: 90_000 }

async function open(browser, options) {
  const page = await browser.newPage(options)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  // The page's fonts and analytics are not what is being checked.
  await page.route('**/*', (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  )
  await page.goto(`${origin}three/`, { waitUntil: 'domcontentloaded' })
  const section = page.locator('#kumiko')
  await section.scrollIntoViewIfNeeded()
  const stage = section.locator('.kumiko-stage')
  const waitFor = (name, value, options) =>
    page.waitForFunction(
      ([key, expected]) =>
        document.querySelector('.kumiko-stage').getAttribute(`data-${key}`) === expected,
      [name, value],
      options,
    )
  return { page, errors, section, stage, waitFor, canvas: stage.locator('canvas') }
}

/** How much of a picture is paper with light behind it, and none of its wood. */
function litPixels(page, png) {
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    let count = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 185 && data[i] > data[i + 2] * 1.4) count++
    }
    return count
  }, png.toString('base64'))
}

async function changesFrom(canvas, before) {
  for (let i = 0; i < 40; i++) {
    const now = await canvas.screenshot()
    if (!now.equals(before)) return now
  }
  throw new Error('the picture did not change')
}

/** Asked for less motion, so every step is one still picture. */
async function still(browser, width) {
  const { page, errors, section, stage, waitFor, canvas } = await open(browser, {
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  })
  await section.getByRole('button', { name: 'Play', exact: true }).click({ trial: true })
  await canvas.waitFor()
  assert.equal(await canvas.count(), 1)
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    `/three/ overflows at ${width}px`,
  )

  // The finished panel at once: no strips flying in, and no frame loop.
  await waitFor('moving', 'false')
  await page.waitForFunction(
    () => document.querySelector('.kumiko-stage canvas').getBoundingClientRect().width > 300,
  )
  let picture = await canvas.screenshot()
  for (let i = 0; i < 40 && (await litPixels(page, picture)) < 5000; i++) {
    picture = await canvas.screenshot()
  }
  const lit = await litPixels(page, picture)
  assert.ok(lit >= 5000, `the panel is not lit: ${lit} pixels`)
  if (process.env.THREE_SCREENSHOT_DIR) {
    await section.screenshot({
      path: path.join(process.env.THREE_SCREENSHOT_DIR, `kumiko-${width}.png`),
    })
  }

  // A press on the panel, the same from the keyboard, and the picker.
  await waitFor('pattern', 'asanoha')
  const box = await canvas.boundingBox()
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } })
  await waitFor('pattern', 'goma')
  picture = await changesFrom(canvas, picture)
  const control = stage.getByRole('button', { name: 'Send Kikko across the panel', exact: true })
  await control.focus()
  const reached = await control.boundingBox()
  assert.ok(reached.width > 100 && reached.height >= 44, 'the focused control cannot be seen')
  await page.keyboard.press('Enter')
  await waitFor('pattern', 'kikko')
  await changesFrom(canvas, picture)
  await section.getByRole('radio', { name: 'Kikko', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await waitFor('pattern', 'asanoha')
  assert.equal(await stage.getAttribute('data-moving'), 'false')
  assert.deepEqual(errors, [])
  await page.close()
}

async function moving(browser) {
  const { page, errors, section, stage, waitFor, canvas } = await open(browser, {
    // The narrow stage has a third of the pixels of the wide one to draw.
    viewport: { width: 390, height: 900 },
  })
  await waitFor('moving', 'true')
  await canvas.waitFor()

  // A picked pattern crosses the panel and stays, and then the loop ends.
  await section.getByRole('radio', { name: 'Goma', exact: true }).click()
  await section.getByRole('button', { name: 'Play', exact: true }).waitFor()
  await waitFor('moving', 'true')
  await waitFor('moving', 'false', SLOW)
  assert.equal(await stage.getAttribute('data-pattern'), 'goma')

  await section.getByRole('button', { name: 'Play', exact: true }).click()
  await waitFor('moving', 'true')
  await changesFrom(canvas, await canvas.screenshot())
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await waitFor('moving', 'false')
  await section.scrollIntoViewIfNeeded()
  await waitFor('moving', 'true')

  await section.getByRole('button', { name: 'Pause', exact: true }).click()
  await waitFor('moving', 'false')
  const paused = await canvas.screenshot()
  await page.waitForTimeout(250)
  assert.ok((await canvas.screenshot()).equals(paused), 'a paused panel still moves')
  assert.deepEqual(errors, [])
  await page.close()
}

let browser
try {
  browser = await chromium.launch({ executablePath, args })
  await still(browser, 390)
  await still(browser, 1280)
  await moving(browser)
  await browser.close()
  browser = await chromium.launch({ executablePath, args: [...args, '--disable-webgl'] })
  const { section } = await open(browser)
  await section.getByText('The animation needs WebGL.', { exact: false }).waitFor()
  assert.equal(await section.getByRole('button', { name: 'Play', exact: true }).isDisabled(), true)
  console.log(
    'Three: Kumiko drawn at 390/1280px without overflow; press, keyboard and picker; pause, offscreen pause and reduced motion; fallback without WebGL',
  )
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
}
