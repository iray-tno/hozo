// End-to-end browser verification of the interactive A2UI guide page
// (`/docs/renderers/a2ui/`): verifies hydration, live agent updates, client-side
// checks, Stage 2 rich controls + Modal, progressive JSONL/SSE streaming via
// `consumeA2uiStream`, Tabs + Markdown, strict VALIDATION_FAILED rejection,
// and the JSON Schema 2020-12 catalog viewer.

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
  if (process.env.CI) throw new Error('A2UI guide: browser required in CI')
  console.log('A2UI guide: no browser found; skipped')
  process.exit(0)
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
})

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${server.address().port}/hozo/docs/renderers/a2ui/`
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

try {
  const page = await browser.newPage()
  const pageErrors = []
  page.on('pageerror', (err) => pageErrors.push(err.message))

  await page.goto(url, { waitUntil: 'networkidle' })
  const playground = page.locator('[data-a2ui-playground]')
  const stage = playground.locator('[data-a2ui-stage]')
  await playground.scrollIntoViewIfNeeded()
  await stage.getByText('Release 0.7.0 Gate').waitFor()
  const overflow = await page.evaluate(() => {
    const el = document.querySelector('[data-a2ui-playground]')
    return el ? el.scrollWidth - el.clientWidth : 0
  })
  assert.ok(overflow <= 1, `A2UI playground overflowed horizontally by ${overflow}px`)

  // 1. Approval gate: initially disabled, unlocks via simulated updateDataModel, dispatches action with sendDataModel.
  const approve = stage.getByRole('button', { name: 'Approve release' })
  assert.equal(await approve.isDisabled(), true)
  await playground.getByRole('button', { name: 'Simulate agent update' }).click()
  assert.equal(await approve.isDisabled(), false)
  await stage.getByText('browser-audit: passed').waitFor()
  await approve.click()
  await playground.getByRole('button', { name: 'Events (1)' }).click()
  const eventText = await playground.locator('[data-a2ui-events]').textContent()
  assert.match(eventText ?? '', /"approve_release"/)
  assert.match(eventText ?? '', /"dataModel"/)

  // 2. Form + checks: inline email and required checks clear reactively and unlock Save settings.
  await playground.getByRole('button', { name: 'Form + checks' }).click()
  await stage.getByText('Enter a valid email address.').waitFor()
  await stage.getByText('Pick a target cluster.').waitFor()
  const save = stage.getByRole('button', { name: 'Save settings' })
  assert.equal(await save.isDisabled(), true)
  await stage.getByRole('textbox', { name: 'Owner email' }).fill('ops@hozo.dev')
  await stage.getByRole('radio', { name: 'Tokyo' }).click()
  assert.equal(await stage.getByText('Enter a valid email address.').count(), 0)
  assert.equal(await stage.getByText('Pick a target cluster.').count(), 0)
  assert.equal(await save.isDisabled(), false)

  // 3. Rich controls + Modal: TextArea, Select, MultiSelect, Slider, Accordion, and Modal action dispatch.
  await playground.getByRole('button', { name: 'Rich controls + Modal' }).click()
  await stage.getByText('Maintenance Window', { exact: true }).waitFor()
  await stage.getByRole('combobox', { name: 'Region' }).selectOption('eu-central')
  await stage.getByRole('option', { name: 'PagerDuty' }).click()
  const slider = stage.getByRole('slider', { name: 'Canary rollout (%)' })
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await stage.getByText('25', { exact: true }).waitFor()
  await stage.getByRole('button', { name: 'Rollback policy' }).click()
  await stage
    .getByText('Auto-rollback triggers if 5xx error rate exceeds 1% for 2 minutes.')
    .waitFor()
  await stage.getByRole('button', { name: 'Review & schedule' }).click()
  const dialog = page.getByRole('dialog', { name: 'Confirm maintenance window' })
  await dialog.waitFor()
  await dialog.getByText('Region eu-central (25% canary) on 2026-12-15 at 09:30.').waitFor()
  await dialog.getByRole('button', { name: 'Confirm schedule' }).click()
  await dialog.getByRole('button', { name: 'Dismiss' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await playground.getByRole('button', { name: 'Events (1)' }).click()
  const richEvent = await playground.locator('[data-a2ui-events]').textContent()
  assert.match(richEvent ?? '', /"schedule_maintenance"/)
  assert.match(richEvent ?? '', /"eu-central"/)

  // 4. Streaming (JSONL / SSE): runs real consumeA2uiStream in both JSONL and SSE formats.
  await playground.getByRole('button', { name: 'Streaming (JSONL / SSE)' }).click()
  await playground
    .locator('[data-a2ui-stream-status]')
    .getByText('Streamed 5 messages (JSONL)')
    .waitFor()
  await stage.getByText('a2ui-schemas: 19 strict components').waitFor()
  await playground.getByRole('button', { name: 'SSE', exact: true }).click()
  await playground
    .locator('[data-a2ui-stream-status]')
    .getByText('Streamed 5 messages (SSE)')
    .waitFor()
  await stage.getByRole('button', { name: 'Promote streamed build' }).click()
  await playground.getByRole('button', { name: 'Events (1)' }).click()
  const streamEvent = await playground.locator('[data-a2ui-events]').textContent()
  assert.match(streamEvent ?? '', /"promote_build"/)
  assert.match(streamEvent ?? '', /"2026\.12"/)

  // 5. Markdown + Tabs: badge overflow and tab switch with formatString.
  await playground.getByRole('button', { name: 'Markdown + Tabs' }).click()
  await stage.getByText('99+').waitFor()
  await stage.getByRole('tab', { name: 'Details' }).click()
  await stage.getByText('Catalog urn:hozo:a2ui:ui:v1 verified on Web and React Native.').waitFor()

  // 6. Security boundary: rogue className fails with VALIDATION_FAILED.
  await playground.getByRole('button', { name: 'Security boundary' }).click()
  await playground.getByRole('button', { name: 'Inject rogue className' }).click()
  const errBanner = await playground.locator('[data-a2ui-error]').textContent()
  assert.match(errBanner ?? '', /VALIDATION_FAILED/)
  assert.match(errBanner ?? '', /className/i)

  // 7. Catalog Schema tab displays all 19 strict components in JSON Schema 2020-12.
  await playground.getByRole('button', { name: 'Catalog Schema' }).click()
  const schemaText = await playground.locator('[data-a2ui-schema]').textContent()
  assert.match(schemaText ?? '', /json-schema\.org\/draft\/2020-12\/schema/)
  assert.match(schemaText ?? '', /"additionalProperties": false/)
  assert.match(schemaText ?? '', /"DateTimeInput"/)
  assert.match(schemaText ?? '', /"Modal"/)

  assert.deepEqual(pageErrors, [], `unexpected page errors: ${pageErrors.join('; ')}`)
  console.log('A2UI guide: all 7 interactive playground checks passed in Chromium')
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
}
