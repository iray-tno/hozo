// The studies on the /three/ page, in a real browser: what the scenes' own tests
// cannot see. That each is drawn at all, fits a phone, answers a press and the
// keyboard, and stops drawing when nobody is looking. How they move is tested in
// `examples/three-*`; Kumimono, on the same page, has its own check.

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

// `node scripts/check-three.mjs dist kanawa` checks that one alone.
const only = process.argv[3]
const STUDIES = [
  {
    id: 'kumiko',
    choices: ['asanoha', 'goma', 'kikko'],
    // What a press does next, before any and after each of two.
    presses: [
      'Send Goma across the panel',
      'Send Kikko across the panel',
      'Send Asanoha across the panel',
    ],
    /** Whether a pixel is paper with light behind it, and none of its wood. */
    lit: 'r > 185 && r > b * 1.4',
  },
  {
    id: 'kanawa',
    choices: ['cut', 'lay', 'slide', 'lock'],
    presses: ['Look inside the joint', 'Look at the wood again', 'Look inside the joint'],
    /** Whether it is wood under the lamp, and none of the haze behind it. */
    lit: 'r > 150 && r > b * 1.25',
  },
  {
    id: 'otemon',
    choices: ['dovetail', 'peak', 'apart'],
    presses: ['Take an X-ray', 'Look at the wood again', 'Take an X-ray'],
    /** Whether it is wood, and none of the stone around it. */
    lit: 'r > 110 && r > b * 1.5',
  },
  {
    id: 'kawai',
    choices: ['frame', 'chair', 'cube'],
    presses: ['Keep the joints open', 'Let the joints close', 'Keep the joints open'],
    /** Whether it is wood, light or dark, and none of the floor under it. */
    lit: 'r > 100 && r > b * 1.35',
  },
  {
    id: 'kumihimo',
    choices: ['dots', 'swirl', 'stripes'],
    presses: ['Look through the silk', 'Look at the silk again', 'Look through the silk'],
    /** Whether it is silk of the first pattern, indigo or gold. */
    lit: '(b > 90 && b > r * 1.3) || (r > 150 && r > b * 1.5)',
  },
  {
    id: 'chidori',
    choices: ['plain', 'hozo', 'houndstooth'],
    presses: ['Saw it open', 'Put it back together', 'Saw it open'],
    /** Whether it is the light wood. */
    lit: 'r > 170 && g > 120 && r > b * 1.25',
  },
].filter(({ id }) => !only || id === only)
assert.ok(STUDIES.length > 0, `there is no study called ${only}`)

async function open(browser, { id }, options) {
  const page = await browser.newPage(options)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  // The page's fonts and analytics are not what is being checked.
  await page.route('**/*', (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  )
  await page.goto(`${origin}three/`, { waitUntil: 'domcontentloaded' })
  const section = page.locator(`#${id}`)
  await section.scrollIntoViewIfNeeded()
  const stage = section.locator('[data-moving]')
  const waitFor = (name, value, options) =>
    page.waitForFunction(
      ([study, key, expected]) =>
        document.querySelector(`#${study} [data-moving]`).getAttribute(`data-${key}`) === expected,
      [id, name, value],
      options,
    )
  return { page, errors, section, stage, waitFor, canvas: stage.locator('canvas') }
}

/** How many pixels of a picture are what the light in the scene falls on. */
function litPixels(page, png, lit) {
  return page.evaluate(
    async ([base64, test]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${base64}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      const isLit = new Function('r', 'g', 'b', `return ${test}`)
      let count = 0
      for (let i = 0; i < data.length; i += 4) {
        if (isLit(data[i], data[i + 1], data[i + 2])) count++
      }
      return count
    },
    [png.toString('base64'), lit],
  )
}

async function changesFrom(canvas, before) {
  for (let i = 0; i < 40; i++) {
    const now = await canvas.screenshot()
    if (!now.equals(before)) return now
  }
  throw new Error('the picture did not change')
}

/** Asked for less motion, so every step is one still picture. */
async function still(browser, study, width) {
  const { page, errors, section, stage, waitFor, canvas } = await open(browser, study, {
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  })
  const where = `${study.id} at ${width}px`
  await section.getByRole('button', { name: 'Play', exact: true }).click({ trial: true })
  await canvas.waitFor()
  assert.equal(await canvas.count(), 1)
  // The page does not scroll sideways for a control that sticks out of its card, nor for
  // words that stick out of their own box.
  const sticking = await section.evaluate((element) => {
    const { right } = element.querySelector('[data-moving]').getBoundingClientRect()
    return [...element.querySelectorAll('h2, p, a, button, [role=radio]')]
      .filter(
        (child) =>
          child.getBoundingClientRect().right > right + 1 ||
          child.scrollWidth > child.clientWidth + 1,
      )
      .map((child) => child.textContent)
  })
  assert.deepEqual(sticking, [], `${where}: these stick out`)
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    `/three/ overflows at ${width}px`,
  )

  // The whole scene at once: nothing flying in, and no frame loop.
  await waitFor('moving', 'false')
  await page.waitForFunction(
    ([id, least]) => document.querySelector(`#${id} canvas`).getBoundingClientRect().width > least,
    [study.id, width / 2],
  )
  let picture = await canvas.screenshot()
  for (let i = 0; i < 40 && (await litPixels(page, picture, study.lit)) < 5000; i++) {
    picture = await canvas.screenshot()
  }
  const lit = await litPixels(page, picture, study.lit)
  assert.ok(lit >= 5000, `${where} is dark: ${lit} pixels are lit`)
  if (process.env.THREE_SCREENSHOT_DIR) {
    await section.screenshot({
      path: path.join(process.env.THREE_SCREENSHOT_DIR, `${study.id}-${width}.png`),
    })
  }

  // A press on the picture, and the same from the keyboard.
  const control = (label) => stage.getByRole('button', { name: label, exact: true })
  const [first, second, third] = study.presses
  await control(first).waitFor({ state: 'attached' })
  const box = await canvas.boundingBox()
  await canvas.click({ position: { x: box.width / 2, y: box.height * 0.6 } })
  await control(second).waitFor({ state: 'attached' })
  picture = await changesFrom(canvas, picture)
  await control(second).focus()
  const reached = await control(second).boundingBox()
  assert.ok(reached.width > 100 && reached.height >= 44, 'the focused control cannot be seen')
  await page.keyboard.press('Enter')
  await control(third).waitFor({ state: 'attached' })
  picture = await changesFrom(canvas, picture)

  // The picker, from the keyboard, all the way round. What it says about each
  // choice changes, and must not move the page under a scene that plays.
  const { height } = await section.boundingBox()
  let chosen = await stage.getAttribute('data-choice')
  await section.getByRole('radio', { name: new RegExp(chosen, 'i') }).focus()
  for (let i = 0; i < study.choices.length; i++) {
    chosen = study.choices[(study.choices.indexOf(chosen) + 1) % study.choices.length]
    await page.keyboard.press('ArrowRight')
    await waitFor('choice', chosen)
    picture = await changesFrom(canvas, picture)
    assert.equal((await section.boundingBox()).height, height, `${where}: ${chosen} is taller`)
  }
  assert.equal(await stage.getAttribute('data-moving'), 'false')
  assert.deepEqual(errors, [])
  await page.close()
}

async function moving(browser, study) {
  const { page, errors, section, stage, waitFor, canvas } = await open(browser, study, {
    // The narrow stage has a third of the pixels of the wide one to draw.
    viewport: { width: 390, height: 900 },
  })
  await waitFor('moving', 'true')
  await canvas.waitFor()

  // What someone picks arrives and stays, and then the loop ends.
  const picked = study.choices[1]
  await section.getByRole('radio', { name: new RegExp(picked, 'i') }).click()
  await section.getByRole('button', { name: 'Play', exact: true }).waitFor()
  await waitFor('moving', 'true')
  await waitFor('moving', 'false', SLOW)
  assert.equal(await stage.getAttribute('data-choice'), picked)

  await section.getByRole('button', { name: 'Play', exact: true }).click()
  await waitFor('moving', 'true')
  await page.waitForFunction(
    (id) => document.querySelector(`#${id} canvas`)?.dataset.hozoFrameloop === 'running',
    study.id,
  )
  await changesFrom(canvas, await canvas.screenshot())
  await page.evaluate(() =>
    scrollTo(0, window.scrollY > document.body.scrollHeight / 2 ? 0 : document.body.scrollHeight),
  )
  await page.waitForFunction(
    (id) => document.querySelector(`#${id} canvas`)?.dataset.hozoFrameloop === 'paused',
    study.id,
  )
  await section.scrollIntoViewIfNeeded()
  await page.waitForFunction(
    (id) => document.querySelector(`#${id} canvas`)?.dataset.hozoFrameloop === 'running',
    study.id,
  )

  await section.getByRole('button', { name: 'Pause', exact: true }).click()
  await waitFor('moving', 'false')
  const paused = await canvas.screenshot()
  await page.waitForTimeout(250)
  assert.ok((await canvas.screenshot()).equals(paused), `a paused ${study.id} still moves`)
  assert.deepEqual(errors, [])
  await page.close()
}

/** Between a phone and a desktop, what is said about one choice may take a line more. */
async function steady(browser, study, width) {
  const { page, section, waitFor } = await open(browser, study, {
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  })
  const heights = {}
  for (const choice of study.choices) {
    await section.getByRole('radio', { name: new RegExp(choice, 'i') }).click()
    await waitFor('choice', choice)
    heights[choice] = (await section.boundingBox()).height
  }
  assert.equal(
    new Set(Object.values(heights)).size,
    1,
    `${study.id} at ${width}px changes its height: ${JSON.stringify(heights)}`,
  )
  await page.close()
}

async function without(browser, study) {
  const { page, section } = await open(browser, study)
  await section.getByText('The animation needs WebGL.', { exact: false }).waitFor()
  assert.equal(await section.getByRole('button', { name: 'Play', exact: true }).isDisabled(), true)
  await page.close()
}

let browser
try {
  browser = await chromium.launch({ executablePath, args })
  for (const study of STUDIES) {
    await still(browser, study, 320)
    await still(browser, study, 1280)
    await steady(browser, study, 700)
    await moving(browser, study)
  }
  await browser.close()
  browser = await chromium.launch({ executablePath, args: [...args, '--disable-webgl'] })
  for (const study of STUDIES) await without(browser, study)
  console.log(
    `Three: ${STUDIES.map(({ id }) => id).join(', ')} drawn at 320/1280px without overflow; press, keyboard and picker; pause, offscreen pause and reduced motion; fallback without WebGL`,
  )
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
}
