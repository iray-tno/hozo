// Real-browser check that a 3D surface is drawn again after the browser takes
// its WebGL context away and gives it back (#3244).
//
// What counts is the pixels on the page. Three reports "Context Restored" and
// a submitted render either way, and a surface that draws on demand has nobody
// to ask it for the frame that was lost.

import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
const cycles = 3
const executablePath = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((candidate) => candidate && existsSync(candidate))

if (!executablePath) {
  if (process.env.CI) throw new Error('three context loss check: browser required in CI')
  console.log('three context loss check: no browser found; skipped')
  process.exit(0)
}

const { build } = await import('esbuild')
const dist = mkdtempSync(path.join(tmpdir(), 'hozo-three-context-loss-'))
const server = createServer((req, res) => {
  const name = (req.url ?? '/').split('?')[0]
  const file = path.join(dist, name === '/' ? 'index.html' : name.replace(/^\//, ''))
  if (!file.startsWith(dist) || !existsSync(file)) {
    res.writeHead(404).end('not found')
    return
  }
  res.writeHead(200, {
    'content-type': file.endsWith('.js')
      ? 'text/javascript; charset=utf-8'
      : 'text/html; charset=utf-8',
  })
  res.end(readFileSync(file))
})

/** Runs before the page: reach each canvas's loss extension, and count its listeners. */
function instrument() {
  const extensions = new WeakMap()
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const context = getContext.apply(this, args)
    if (context && String(args[0]).startsWith('webgl') && !extensions.has(this)) {
      extensions.set(this, context.getExtension('WEBGL_lose_context'))
    }
    return context
  }
  const counts = { webglcontextlost: 0, webglcontextrestored: 0 }
  const listen = HTMLCanvasElement.prototype.addEventListener
  for (const [method, step] of [
    ['addEventListener', 1],
    ['removeEventListener', -1],
  ]) {
    const original = HTMLCanvasElement.prototype[method]
    HTMLCanvasElement.prototype[method] = function (type, ...rest) {
      if (type in counts) counts[type] += step
      return original.call(this, type, ...rest)
    }
  }
  window.__hozoContext = {
    listeners: () => ({ ...counts }),
    // The check's own listeners stay out of the count.
    once: (canvas, type, run) => listen.call(canvas, type, run, { once: true }),
    lose: (canvas) => extensions.get(canvas).loseContext(),
    restore: (canvas) => extensions.get(canvas).restoreContext(),
  }
}

let browser
try {
  await build({
    entryPoints: [path.join(here, 'context-loss-probe.tsx')],
    bundle: true,
    format: 'esm',
    jsx: 'automatic',
    outfile: path.join(dist, 'probe.js'),
    // Only the development build of React mounts twice under StrictMode.
    define: { 'process.env.NODE_ENV': '"development"' },
    logLevel: 'silent',
  })
  writeFileSync(
    path.join(dist, 'index.html'),
    '<!doctype html><meta charset="utf-8"><style>html,body{margin:0}</style><div id="app"></div><script type="module" src="/probe.js"></script>',
  )
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({
    executablePath,
    args: [
      '--no-sandbox',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      // Without Vulkan, showing a WebGPU canvas takes the GPU process down.
      '--enable-unsafe-webgpu',
      '--enable-features=Vulkan',
      '--use-vulkan=swiftshader',
    ],
  })
  const page = await browser.newPage({ viewport: { width: 700, height: 300 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(instrument)
  await page.goto(`http://127.0.0.1:${server.address().port}/`)

  /** How many of the texture's four colours the surface shows on the page. */
  const look = async (id) => {
    const png = (await page.locator(`#${id}`).screenshot()).toString('base64')
    return page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(
        await (await fetch(`data:image/png;base64,${data}`)).blob(),
      )
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext('2d')
      context.drawImage(bitmap, 0, 0)
      const { data: pixels } = context.getImageData(0, 0, bitmap.width, bitmap.height)
      const wanted = [
        [220, 38, 38],
        [37, 99, 235],
        [22, 163, 74],
        [234, 179, 8],
      ]
      const counts = wanted.map(() => 0)
      for (let at = 0; at < pixels.length; at += 4) {
        const match = wanted.findIndex((colour) =>
          colour.every((channel, index) => Math.abs(channel - pixels[at + index]) <= 6),
        )
        if (match >= 0) counts[match] += 1
      }
      return counts
    }, png)
  }
  const drawn = (counts) => counts.every((count) => count > 200)
  const waitDrawn = async (id, limit = 2500) => {
    const start = Date.now()
    let counts
    do {
      counts = await look(id)
      if (drawn(counts)) break
      await page.waitForTimeout(50)
    } while (Date.now() - start < limit)
    return { counts }
  }
  const act = (id, action) =>
    page.evaluate(
      ([name, what]) => {
        const canvas = document.querySelector(`#${name} canvas`)
        const type = what === 'lose' ? 'webglcontextlost' : 'webglcontextrestored'
        const event = new Promise((resolve) => {
          window.__hozoContext.once(canvas, type, () => resolve(true))
          setTimeout(() => resolve(false), 1500)
        })
        window.__hozoContext[what](canvas)
        return event
      },
      [id, action],
    )
  const state = (id) =>
    page.evaluate((name) => {
      const record = window.__hozoContextLoss[name]
      return {
        backend: record.backend(),
        camera: record.camera(),
        errors: record.errors,
        memory: record.memory(),
        presses: record.presses,
        renderers: record.renderers,
      }
    }, id)
  const press = async (id) => {
    const before = (await state(id)).presses
    await page.locator(`#${id} canvas`).click({ position: { x: 90, y: 60 } })
    return (await state(id)).presses - before
  }

  const drewAgain = async (id, at, expected) => {
    const { counts } = await waitDrawn(id)
    assert.ok(
      counts.every((count, index) => Math.abs(count - expected[index]) <= 4),
      `${at}: drew ${counts} pixels of each colour, ${expected} before`,
    )
    assert.equal(await press(id), 1, `${at}: the object could not be pressed`)
  }

  const ids = await page
    .waitForFunction(() => {
      const names = Object.keys(window.__hozoContextLoss)
      return names.length === 8 && names
    })
    .then((handle) => handle.jsonValue())
  for (const id of ids) {
    const first = await waitDrawn(id)
    assert.ok(drawn(first.counts), `${id} never drew: ${first.counts}`)
    assert.equal(await press(id), 1, `${id} could not be pressed before the loss`)
    const before = await state(id)
    for (let cycle = 1; cycle <= cycles; cycle += 1) {
      const at = `${id}, loss ${cycle}`
      if (before.backend === 'webgpu') {
        // A device is never given back, so there is nothing to restore, and no
        // telling how long the surface is blank.
        await page.evaluate((name) => window.__hozoContextLoss[name].destroyDevice(), id)
        await page.waitForFunction(
          ([name, count]) => window.__hozoContextLoss[name].renderers > count,
          [id, before.renderers + cycle - 1],
          { timeout: 5000 },
        )
        await drewAgain(id, at, first.counts)
        continue
      }
      assert.ok(await act(id, 'lose'), `${at}: the context was not lost`)
      // Without this, a browser that keeps the last picture would pass below
      // with nothing drawn again.
      assert.ok(!drawn(await look(id)), `${at}: the picture outlived its context`)
      // A request that arrives while there is nothing to draw on must be harmless.
      await page.evaluate((name) => window.__hozoContextLoss[name].invalidate(), id)
      assert.ok(await act(id, 'restore'), `${at}: the context was not restored`)
      await drewAgain(id, at, first.counts)
    }
    const after = await state(id)
    assert.deepEqual(after.camera, before.camera, `${id}: the camera moved`)
    assert.deepEqual(after.memory, before.memory, `${id}: resources grew`)
    assert.deepEqual(after.errors, [])
    // The control: an ordinary remount gives the same picture.
    await page.evaluate((name) => window.__hozoContextLoss[name].setMounted(false), id)
    await page.evaluate((name) => window.__hozoContextLoss[name].setMounted(true), id)
    assert.ok(drawn((await waitDrawn(id)).counts), `${id}: a remount did not draw`)
  }

  // The real thing, once: the GPU process dies and takes every surface with it.
  // After a second crash Chromium refuses the page any GPU, so there is no loop.
  const counted = (key) =>
    page.evaluate(
      (name) => Object.values(window.__hozoContextLoss).map((record) => record[name]),
      key,
    )
  const before = {}
  for (const id of ids) before[id] = (await waitDrawn(id)).counts
  const renderers = await counted('renderers')
  const backends = await Promise.all(ids.map(async (id) => (await state(id)).backend))
  const session = await browser.newBrowserCDPSession()
  await session.send('Browser.crashGpuProcess').catch(() => undefined)
  await page.waitForFunction(
    (previous) =>
      Object.entries(window.__hozoContextLoss).every(
        ([name, record], index) => !name.startsWith('webgpu') || record.renderers > previous[index],
      ),
    renderers,
    { timeout: 10_000 },
  )
  for (const id of ids) await drewAgain(id, `${id}, GPU process crash`, before[id])

  for (const id of ids)
    await page.evaluate((name) => window.__hozoContextLoss[name].setMounted(false), id)
  // R3F disposes its renderer half a second after the unmount.
  await page
    .waitForFunction(
      () => Object.values(window.__hozoContext.listeners()).every((count) => count === 0),
      undefined,
      { timeout: 3000 },
    )
    .catch(() => undefined)
  assert.deepEqual(await page.evaluate(() => window.__hozoContext.listeners()), {
    webglcontextlost: 0,
    webglcontextrestored: 0,
  })
  assert.deepEqual(errors, [])
  console.log(
    `three context loss check: ${ids.length} surfaces drew the same picture again after each of ${cycles} losses and a GPU process crash, and no listener was left (WebGPU: ${backends.includes('webgpu') ? 'yes' : 'no adapter, so its WebGL 2 backend'})`,
  )
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
  rmSync(dist, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
}
