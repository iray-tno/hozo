import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(new URL('../../packages/maps/package.json', import.meta.url))(
  'playwright-core',
)
const { preview } = createRequire(
  new URL('../../examples/login-demo/package.json', import.meta.url),
)('vite')
const server = await preview({
  root: 'examples/login-demo',
  configFile: false,
  preview: { host: '127.0.0.1' },
})
try {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    for (const mode of ['hand', 'compiled', 'dynamic']) {
      const page = await browser.newPage()
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Profiler.enable')
      await cdp.send('Profiler.setSamplingInterval', { interval: 100 })
      await cdp.send('Profiler.start')
      page.on('pageerror', (error) => console.error(error))
      await page.goto(`${server.resolvedUrls.local[0]}?${mode}`)
      await page.waitForFunction(() => globalThis.screenSamples !== undefined, null, {
        timeout: 120000,
      })
      const { profile } = await cdp.send('Profiler.stop')
      const data = await page.evaluate(() => globalThis.screenSamples)
      assert.ok(Array.isArray(data) && data.length === 18, String(data))
      writeFileSync(`artifacts/${mode}.cpuprofile`, JSON.stringify(profile))
      await page.close()
    }
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
