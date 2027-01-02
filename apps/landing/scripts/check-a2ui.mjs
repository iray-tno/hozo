// End-to-end browser verification of the interactive A2UI guide page
// (`/docs/renderers/a2ui/`): verifies hydration, live agent updates, client-side
// checks, Stage 2 rich controls + Modal, progressive JSONL/SSE streaming via
// `consumeA2uiStream`, Tabs + Markdown, strict VALIDATION_FAILED rejection,
// the JSON Schema 2020-12 catalog viewer and opt-in chart views.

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
  // Scrolling starts client:visible hydration. The server-rendered gate can
  // already be visible while the first update click would be lost (#2756).
  await page
    .locator('astro-island[component-export="A2uiPlayground"]:not([ssr])')
    .waitFor({ state: 'attached' })
  await stage.getByText('Release 0.7.0 Gate').waitFor()
  const overflow = await page.evaluate(() => {
    const el = document.querySelector('[data-a2ui-playground]')
    return el ? el.scrollWidth - el.clientWidth : 0
  })
  assert.ok(overflow <= 1, `A2UI playground overflowed horizontally by ${overflow}px`)

  // Verify no descendant inside the rendered surface card protrudes past the
  // card border at desktop width (where badges or button rows in horizontal
  // Stacks would otherwise spill out into the outer panel).
  const checkStageCardOverflow = async (label) => {
    const worst = await page.evaluate(() => {
      const card = document.querySelector('[data-a2ui-stage]')?.firstElementChild
      if (!card) return null
      const cardRect = card.getBoundingClientRect()
      let maxOverflow = 0
      let culprit = ''
      for (const el of card.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) continue
        const delta = rect.right - cardRect.right
        if (delta > maxOverflow) {
          maxOverflow = delta
          culprit = (el.textContent ?? '').trim().slice(0, 40)
        }
      }
      return { maxOverflow, culprit }
    })
    assert.ok(worst, `expected rendered card in [data-a2ui-stage] (${label})`)
    assert.ok(
      worst.maxOverflow <= 1,
      `A2UI surface card overflowed by ${worst.maxOverflow.toFixed(1)}px at ${label} (culprit: "${worst.culprit}")`,
    )
  }
  await checkStageCardOverflow('desktop')

  // 1. Approval gate: initially disabled, unlocks via simulated updateDataModel, dispatches action with sendDataModel.
  const approve = stage.getByRole('button', { name: 'Approve release' })
  assert.equal(await approve.isDisabled(), true)
  await playground.getByRole('button', { name: 'Simulate agent update' }).click()
  await stage.getByText('browser-audit: passed').waitFor()
  assert.equal(await approve.isDisabled(), false)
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

  // 3. Rich controls + Modal: TextField(longText), Select, ChoicePicker, Slider, Accordion, and Modal action dispatch.
  await playground.getByRole('button', { name: 'Rich controls + Modal' }).click()
  await stage.getByText('Maintenance Window', { exact: true }).waitFor()
  await stage.getByRole('combobox', { name: 'Region' }).selectOption('eu-central')
  await stage.getByRole('checkbox', { name: 'PagerDuty' }).click()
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
  await dialog.getByRole('button', { name: 'Close' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await playground.getByRole('button', { name: 'Events (2)' }).click()
  const richEvent = await playground.locator('[data-a2ui-events]').textContent()
  assert.match(richEvent ?? '', /"schedule_maintenance"/)
  assert.match(richEvent ?? '', /"eu-central"/)

  // 4. Streaming (JSONL / SSE): runs real consumeA2uiStream in both JSONL and SSE formats.
  await playground.getByRole('button', { name: 'Streaming (JSONL / SSE)' }).click()
  await playground
    .locator('[data-a2ui-stream-status]')
    .getByText('Streamed 5 messages (JSONL)')
    .waitFor()
  await stage.getByText('a2ui-schemas: 27 strict components').waitFor()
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
  await stage.getByText('Catalog urn:hozo:a2ui:ui:v2 verified on Web and React Native.').waitFor()

  // 6. Security boundary: rogue className fails with VALIDATION_FAILED.
  await playground.getByRole('button', { name: 'Security boundary' }).click()
  await playground.getByRole('button', { name: 'Inject rogue className' }).click()
  const errBanner = await playground.locator('[data-a2ui-error]').textContent()
  assert.match(errBanner ?? '', /VALIDATION_FAILED/)
  assert.match(errBanner ?? '', /className/i)

  // 7. Catalog Schema tab displays all 27 strict components in JSON Schema 2020-12.
  await playground.getByRole('button', { name: 'Catalog Schema' }).click()
  const schemaText = await playground.locator('[data-a2ui-schema]').textContent()
  assert.match(schemaText ?? '', /json-schema\.org\/draft\/2020-12\/schema/)
  assert.match(schemaText ?? '', /"additionalProperties": false/)
  assert.match(schemaText ?? '', /"DateTimeInput"/)
  assert.match(schemaText ?? '', /"Modal"/)
  assert.match(schemaText ?? '', /"Table"/)
  assert.match(schemaText ?? '', /"NumberInput"/)
  assert.equal(Object.keys(JSON.parse(schemaText).components).length, 27)

  // 7b. Status + Table: Progress bar, Spinner, NumberInput stepping, and accessible Table.
  await playground.getByRole('button', { name: 'Status + Table', exact: true }).click()
  await stage.getByText('Cluster Rollout Status', { exact: true }).waitFor()
  const progressBar = stage.getByRole('progressbar', { name: 'Rollout completion' })
  assert.equal(await progressBar.getAttribute('aria-valuenow'), '72')
  const spin = stage.getByRole('spinbutton', { name: 'Target replicas' })
  assert.equal(await spin.getAttribute('aria-valuenow'), '3')
  await stage.getByRole('button', { name: 'Increase Target replicas' }).click()
  assert.equal(await spin.getAttribute('aria-valuenow'), '4')
  const healthTable = stage.getByRole('table', { name: 'Regional rollout health' })
  await healthTable.getByRole('columnheader', { name: 'p95 (ms)' }).waitFor()
  await healthTable.getByRole('cell', { name: 'ap-northeast' }).waitFor()
  await checkStageCardOverflow('desktop Status + Table')

  // 8. Same rows, four chart views and a list. Change Q1 from 120 to 160: the share
  // becomes 160/640, not 120/600. The editor uses the actual wire data.
  await page.setViewportSize({ width: 320, height: 720 })
  await playground.getByRole('button', { name: 'Approval gate', exact: true }).click()
  await stage.getByText('Release 0.7.0 Gate').waitFor()
  await checkStageCardOverflow('320px Approval gate')
  await playground.getByRole('button', { name: 'Charts', exact: true }).click()
  const schema = JSON.parse(await playground.locator('[data-a2ui-schema]').textContent())
  assert.equal(schema.catalogId, 'urn:hozo:a2ui:ui+charts:v2')
  assert.equal(Object.keys(schema.components).length, 30)
  for (const kind of ['BarChart', 'LineChart', 'PieChart']) assert.ok(schema.components[kind])
  await playground.getByRole('button', { name: 'Messages JSON' }).click()
  const editor = playground.getByRole('textbox', { name: 'A2UI messages JSON' })
  const messages = JSON.parse(await editor.inputValue())
  const quarters = messages[0].createSurface.dataModel.quarters
  assert.equal(quarters[0].orders, 120)
  quarters[0].orders = 160
  await editor.fill(JSON.stringify(messages, null, 2))
  await playground.getByRole('button', { name: 'Apply JSON' }).click()
  for (const [tab, title, amount] of [
    ['Bar', 'Orders by quarter', '160'],
    ['Line', 'Order trend', '160'],
    ['Pie', 'Share of annual orders', '160 (25%)'],
    ['Donut', 'Share of annual orders', '160 (25%)'],
  ]) {
    await stage.getByRole('tab', { name: tab, exact: true }).click()
    const plot = stage.getByRole('group', { name: title, exact: true })
    await plot.locator('svg').waitFor({ state: 'visible' })
    await stage
      .getByRole('table', { name: title })
      .getByText(amount, { exact: true })
      .waitFor({ state: 'attached' })
    await plot.press('ArrowRight')
    await stage.getByText(`Q1. Orders: ${amount}.`, { exact: true }).waitFor({ state: 'attached' })
    if (tab === 'Pie' || tab === 'Donut') {
      // Count only filled slices, not the active slice's outline.
      // A donut slice has both an outer arc and an inner arc.
      const arcs = await plot
        .locator('svg path[d*="A"]:not([fill="none"])')
        .evaluateAll((paths) => paths.map((p) => p.getAttribute('d').split('A').length - 1))
      assert.deepEqual(arcs, Array(4).fill(tab === 'Pie' ? 1 : 2))
    }
  }

  assert.equal(
    await stage.getByRole('group').and(stage.locator('[aria-roledescription="chart"]')).count(),
    2,
  )
  assert.ok(
    await playground.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    'charts fit at 320px',
  )
  await stage.getByRole('tab', { name: 'Values', exact: true }).click()
  const values = stage.getByRole('tabpanel', { name: 'Values' })
  await values.getByText('160', { exact: true }).waitFor()
  assert.deepEqual(await values.locator('p').allTextContents(), [
    'Orders by quarter',
    ...quarters.flatMap(({ quarter, orders }) => [quarter, String(orders)]),
  ])
  assert.ok(
    await playground.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    'counts fit at 320px',
  )
  // The Japanese guide names these controls in its instructions. The wire
  // payload and the Values tab inside it are shared across both languages.
  await page.goto(url.replace('/hozo/docs/', '/hozo/ja/docs/'), { waitUntil: 'networkidle' })
  await playground.scrollIntoViewIfNeeded()
  await page
    .locator('astro-island[component-export="A2uiPlayground"]:not([ssr])')
    .waitFor({ state: 'attached' })
  await playground.getByRole('button', { name: 'グラフ', exact: true }).click()
  await playground.getByRole('button', { name: 'メッセージ JSON', exact: true }).click()
  const japaneseEditor = playground.getByRole('textbox', { name: 'A2UI メッセージ JSON' })
  assert.equal(
    JSON.parse(await japaneseEditor.inputValue())[0].createSurface.dataModel.quarters[0].orders,
    120,
  )
  await japaneseEditor.fill(JSON.stringify(messages, null, 2))
  await playground.getByRole('button', { name: 'JSON を適用' }).click()
  await stage.getByRole('tab', { name: 'Values', exact: true }).click()
  await values.getByText('160', { exact: true }).waitFor()
  assert.ok(
    await playground.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    'Japanese playground fits at 320px',
  )
  assert.deepEqual(pageErrors, [], `unexpected page errors: ${pageErrors.join('; ')}`)
  console.log('A2UI guide: English and Japanese playground checks passed in Chromium')
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
}
