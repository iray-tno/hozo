// The built app, served to a real browser. Without one there is nothing to
// check on the Web, which only a contributor's machine may shrug at.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))

if (process.env.CI) assert.ok(executablePath, 'CI must draw A2UI in a browser')

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

/** `open(width)` gives a page with the app ready; undefined without a browser. */
export async function serveBuiltApp() {
  if (!executablePath) return undefined
  const server = createServer((req, res) => {
    const target = path.join(distDir, req.url === '/' ? 'index.html' : req.url.split('?')[0])
    if (!target.startsWith(distDir) || !existsSync(target)) {
      res.statusCode = 404
      res.end()
      return
    }
    res.setHeader('Content-Type', MIME[path.extname(target)] ?? 'application/octet-stream')
    res.end(readFileSync(target))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] })
  return {
    async open(width) {
      const page = await browser.newPage({ viewport: { width, height: 700 } })
      // The agent's pictures and clips are somewhere else, and stay there.
      await page.route(
        (url) => url.origin !== origin,
        (route) => route.abort(),
      )
      await page.goto(origin)
      await page.waitForFunction(() => Boolean(window.__a2uiSpike))
      return page
    },
    async close() {
      await browser.close()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}
