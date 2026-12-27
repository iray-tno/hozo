import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { report } from './report.mjs'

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
    const page = await browser.newPage()
    page.on('pageerror', (error) => console.error(error))
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForFunction(() => globalThis.screenSamples !== undefined, null, {
      timeout: 120000,
    })
    const data = report(await page.evaluate(() => globalThis.screenSamples))
    console.log(data.summary)
    writeFileSync(
      'artifacts/web.json',
      JSON.stringify({ browser: browser.version(), ...data }, null, 2),
    )
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
