// Real-browser verification that `ThreeCanvas` `frameloop="always"` pauses
// while scrolled out of the viewport, performs zero draws while away, and
// resumes with `delta === 0` and paused time excluded from `elapsed` (#3083).

import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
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
  if (process.env.CI) throw new Error('three offscreen check: browser required in CI')
  console.log('three offscreen check: no browser found; skipped')
  process.exit(0)
}

const { build } = await import('esbuild')
const dist = mkdtempSync(path.join(tmpdir(), 'hozo-three-offscreen-'))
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

let browser
try {
  await build({
    entryPoints: [path.join(here, 'offscreen-probe.tsx')],
    bundle: true,
    format: 'esm',
    jsx: 'automatic',
    outfile: path.join(dist, 'probe.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  })
  writeFileSync(
    path.join(dist, 'index.html'),
    '<!doctype html><meta charset="utf-8"><style>html,body{margin:0}</style><div id="app"></div><script type="module" src="/probe.js"></script>',
  )
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/`

  browser = await chromium.launch({
    executablePath,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto(url, { waitUntil: 'domcontentloaded' })
  // Wait for both WebGL renderers to finish mounting and paint their initial frame.
  await page.waitForFunction(
    () =>
      window.__hozoThreeProbe?.webglAlways.renders >= 1 &&
      window.__hozoThreeProbe?.webglDemand.renders >= 1,
  )

  // 1. Mounted 6000 px below a 500 px viewport: zero animation frames or draws.
  const mounted = await page.evaluate(() => ({
    frameloop: document.querySelector('#always-webgl')?.dataset.hozoFrameloop,
    webglRenders: window.__hozoThreeProbe.webglAlways.renders,
    webglFrames: window.__hozoThreeProbe.webglAlways.frames.length,
    portableFrames: window.__hozoThreeProbe.portableAlways.frames.length,
  }))
  assert.equal(mounted.frameloop, 'paused')
  await page.waitForTimeout(400)
  const stillOffscreen = await page.evaluate(() => ({
    webglRenders: window.__hozoThreeProbe.webglAlways.renders,
    webglFrames: window.__hozoThreeProbe.webglAlways.frames.length,
    portableFrames: window.__hozoThreeProbe.portableAlways.frames.length,
  }))
  assert.equal(
    stillOffscreen.webglRenders,
    mounted.webglRenders,
    'off-screen WebGL canvas kept drawing',
  )
  assert.equal(stillOffscreen.webglFrames, 0, 'off-screen WebGL canvas ran onFrame')
  assert.equal(stillOffscreen.portableFrames, 0, 'off-screen portable canvas ran onFrame')

  // 2. Demand mode and invalidate() continue to work while off-screen.
  const demandBefore = await page.evaluate(() => ({
    frameloop: document.querySelector('#demand-webgl')?.dataset.hozoFrameloop,
    renders: window.__hozoThreeProbe.webglDemand.renders,
  }))
  assert.equal(demandBefore.frameloop, 'demand')
  await page.evaluate(() => window.__hozoThreeProbe.invalidateDemand())
  await page.waitForFunction(
    (expected) => window.__hozoThreeProbe.webglDemand.renders >= expected,
    demandBefore.renders + 1,
  )

  // 3. Scroll into view: both WebGL and portable loops start with delta === 0.
  await page.locator('#stage').scrollIntoViewIfNeeded()
  await page.waitForFunction(
    () =>
      document.querySelector('#always-webgl')?.dataset.hozoFrameloop === 'running' &&
      window.__hozoThreeProbe.webglAlways.frames.length >= 3 &&
      window.__hozoThreeProbe.portableAlways.frames.length >= 3,
  )
  const running = await page.evaluate(() => ({
    webgl: window.__hozoThreeProbe.webglAlways.frames.slice(0, 3),
    portable: window.__hozoThreeProbe.portableAlways.frames.slice(0, 3),
  }))
  assert.equal(running.webgl[0].delta, 0)
  assert.equal(running.webgl[0].elapsed, 0)
  assert.ok(running.webgl[1].delta > 0)
  assert.equal(running.portable[0].delta, 0)
  assert.equal(running.portable[0].elapsed, 0)
  assert.ok(running.portable[1].delta > 0)

  // 4. Scroll back out of view: zero draws while hidden.
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForFunction(
    () => document.querySelector('#always-webgl')?.dataset.hozoFrameloop === 'paused',
  )
  await page.waitForTimeout(100)
  const paused = await page.evaluate(() => {
    const webgl = window.__hozoThreeProbe.webglAlways
    const portable = window.__hozoThreeProbe.portableAlways
    return {
      webglRenders: webgl.renders,
      webglCount: webgl.frames.length,
      webglElapsed: webgl.frames.at(-1)?.elapsed ?? 0,
      portableCount: portable.frames.length,
      portableElapsed: portable.frames.at(-1)?.elapsed ?? 0,
    }
  })
  await page.waitForTimeout(450)
  const afterPause = await page.evaluate(() => ({
    webglRenders: window.__hozoThreeProbe.webglAlways.renders,
    webglCount: window.__hozoThreeProbe.webglAlways.frames.length,
    portableCount: window.__hozoThreeProbe.portableAlways.frames.length,
  }))
  assert.equal(afterPause.webglRenders, paused.webglRenders, 'paused WebGL canvas drew off screen')
  assert.equal(afterPause.webglCount, paused.webglCount, 'paused WebGL canvas called onFrame')
  assert.equal(
    afterPause.portableCount,
    paused.portableCount,
    'paused portable canvas called onFrame',
  )

  // 5. Scroll back in view: resumes with delta === 0 and paused gap excluded from elapsed.
  await page.locator('#stage').scrollIntoViewIfNeeded()
  await page.waitForFunction(
    ({ webglTarget, portableTarget }) =>
      document.querySelector('#always-webgl')?.dataset.hozoFrameloop === 'running' &&
      window.__hozoThreeProbe.webglAlways.frames.length >= webglTarget &&
      window.__hozoThreeProbe.portableAlways.frames.length >= portableTarget,
    { webglTarget: paused.webglCount + 3, portableTarget: paused.portableCount + 3 },
  )
  const resumed = await page.evaluate(
    ({ webglIndex, portableIndex }) => ({
      webglFirst: window.__hozoThreeProbe.webglAlways.frames[webglIndex],
      webglSecond: window.__hozoThreeProbe.webglAlways.frames[webglIndex + 1],
      portableFirst: window.__hozoThreeProbe.portableAlways.frames[portableIndex],
      portableSecond: window.__hozoThreeProbe.portableAlways.frames[portableIndex + 1],
    }),
    { webglIndex: paused.webglCount, portableIndex: paused.portableCount },
  )
  assert.equal(resumed.webglFirst.delta, 0, 'first resumed WebGL frame must have delta === 0')
  assert.ok(
    Math.abs(resumed.webglFirst.elapsed - paused.webglElapsed) < 1e-9,
    `paused time leaked into WebGL elapsed: ${resumed.webglFirst.elapsed} vs ${paused.webglElapsed}`,
  )
  assert.ok(resumed.webglSecond.delta > 0 && resumed.webglSecond.elapsed > paused.webglElapsed)

  assert.equal(resumed.portableFirst.delta, 0, 'first resumed portable frame must have delta === 0')
  assert.ok(
    Math.abs(resumed.portableFirst.elapsed - paused.portableElapsed) < 1e-9,
    `paused time leaked into portable elapsed: ${resumed.portableFirst.elapsed} vs ${paused.portableElapsed}`,
  )
  assert.ok(
    resumed.portableSecond.delta > 0 && resumed.portableSecond.elapsed > paused.portableElapsed,
  )

  assert.deepEqual(errors, [])
  console.log(
    'three offscreen check: 0 draws while off-screen (WebGL + portable), demand invalidate intact, resumed with delta=0 and pause excluded from elapsed',
  )
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
  rmSync(dist, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
}
