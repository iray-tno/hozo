// The Expo template over the packed packages: what someone who copies it gets
// from the next release. The template names published versions, so only this
// shows that a change here has not broken it before the release does.
import assert from 'node:assert/strict'
import { cpSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const EXPO_TEMPLATE = fileURLToPath(new URL('../templates/expo/', import.meta.url))

/** The template's manifest with each `@hozo/*` dependency at its tarball. */
export function packedManifest(manifest, tarballs) {
  const next = structuredClone(manifest)
  for (const field of ['dependencies', 'devDependencies']) {
    for (const name of Object.keys(next[field])) {
      if (!name.startsWith('@hozo/')) continue
      assert.ok(tarballs[name], `${name} was not packed`)
      next[field][name] = tarballs[name]
    }
  }
  return next
}

export function prepareExpoTemplate(app, tarballs, workspace) {
  cpSync(EXPO_TEMPLATE, app, {
    recursive: true,
    filter: (from) => !/[\\/](?:node_modules|dist|\.expo)$/.test(from),
  })
  const file = path.join(app, 'package.json')
  const manifest = packedManifest(JSON.parse(readFileSync(file, 'utf8')), tarballs)
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspace)
}

/** The template's home screen with a link to the screen only a device check has. */
export function deviceHome(source) {
  const button = '<Button href="/invite">'
  assert.ok(source.includes(button), 'the home screen has no link to put the other one before')
  return source.replace(button, `<Button href="/safe-area">Safe area</Button>\n        ${button}`)
}

/** Add the screen that measures classes the published packages may not have yet. */
export function addDeviceScreen(app) {
  const home = path.join(app, 'src/app/index.tsx')
  writeFileSync(home, deviceHome(readFileSync(home, 'utf8')))
  cpSync(
    fileURLToPath(new URL('fixtures/expo-template/safe-area.tsx', import.meta.url)),
    path.join(app, 'src/app/safe-area.tsx'),
  )
}

async function visitExport(browser, out, screenshot, check) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
  // A single-page export: every route is index.html.
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    let file = path.join(out, decodeURIComponent(pathname))
    if (!file.startsWith(out) || !existsSync(file) || statSync(file).isDirectory())
      file = path.join(out, 'index.html')
    response.writeHead(200, {
      'content-type': types[path.extname(file)] ?? 'application/octet-stream',
    })
    response.end(readFileSync(file))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const page = await browser.newPage({ viewport: { width: 390, height: 700 } })
  const problems = []
  page.on('pageerror', (error) => problems.push(String(error)))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  try {
    await check(page, `http://127.0.0.1:${server.address().port}/`)
    assert.deepEqual(problems, [], 'the page reports problems')
  } finally {
    await page.screenshot({ path: screenshot }).catch(() => {})
    await page.close()
    await new Promise((resolve) => server.close(resolve))
  }
}

export function driveDashboard(browser, out, screenshots) {
  return visitExport(browser, out, path.join(screenshots, 'dashboard.png'), async (page, url) => {
    let requests = 0
    let jobRequests = 0
    await page.route('https://api.github.com/**', (route) => {
      if (route.request().url().includes('/runs/3/jobs?')) {
        jobRequests++
        return route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: {
            total_count: 1,
            jobs: [
              {
                id: 7,
                name: 'browser',
                conclusion: 'failure',
                started_at: '2026-01-01T00:00:00Z',
                completed_at: '2026-01-01T00:01:07Z',
              },
            ],
          },
        })
      }
      const actions = route.request().url().includes('/actions/runs')
      if (route.request().url().includes('/pulls/1/files')) {
        return route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: [
            {
              filename: 'src/App.tsx',
              status: 'modified',
              additions: 12,
              deletions: 4,
              changes: 16,
              patch: '@@ -1,2 +1,2 @@\n-old layout\n+new layout',
              blob_url: 'https://github.com/iray-tno/hozo/blob/a/src/App.tsx',
            },
          ],
        })
      }
      if (route.request().url().includes('/pulls/1/reviews')) {
        return route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: [
            {
              id: 9,
              user: { login: 'reviewer-1' },
              state: 'APPROVED',
              body: 'Ship it.',
              html_url: 'https://github.com/iray-tno/hozo/pull/1#pullrequestreview-9',
            },
          ],
        })
      }
      if (route.request().url().includes('/issues?'))
        return route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: [
            { number: 4, title: 'Layout issue', labels: [{ name: 'taken:codex-2' }] },
            { number: 5, title: 'New issue', labels: [] },
          ],
        })
      if (!actions) requests++
      return route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: actions
          ? {
              workflow_runs: [
                { id: 3, name: 'CI', workflow_id: 4, head_sha: 'a', conclusion: 'failure' },
              ],
            }
          : [
              {
                number: 1,
                title: 'Fix layout',
                draft: false,
                labels: [{ name: 'bug' }, { name: 'taken:codex-1' }],
                head: { sha: 'a' },
              },
              { number: 2, title: 'Add tests', draft: true, labels: [], head: { sha: 'b' } },
            ],
      })
    })
    await page.goto(url)
    const other = page.getByRole('link', { name: 'Add tests' })
    await other.waitFor()
    const search = page.getByRole('searchbox', { name: 'Filter pull requests' })
    await search.fill('layout')
    await other.waitFor({ state: 'hidden' })
    await page.getByRole('link', { name: 'Fix layout' }).waitFor()
    await page.getByRole('button', { name: 'Clear Filter pull requests' }).click()
    await other.waitFor()
    const filter = (name, pressed) => page.getByRole('button', { name, exact: true, pressed })
    await filter('Ready only', false).click()
    await other.waitFor({ state: 'hidden' })
    await page.getByRole('status').getByText('1 of 2 pull requests').waitFor()
    await filter('Ready only', true).click()
    await other.waitFor()
    await filter('Failed only', false).click()
    await other.waitFor({ state: 'hidden' })
    await page.getByRole('link', { name: 'Fix layout' }).waitFor()
    assert.equal(jobRequests, 0)
    await page.getByRole('button', { name: /Show jobs/ }).click()
    const job = page.getByRole('link', { name: /browser.*failure.*1m 7s/ })
    assert.equal(
      await job.getAttribute('href'),
      'https://github.com/iray-tno/hozo/actions/runs/3/job/7',
    )
    await page.getByRole('button', { name: 'Show files, #1' }).click()
    const fileLink = page.getByRole('link', { name: 'src/App.tsx' })
    await fileLink.waitFor()
    await page.getByRole('button', { name: 'Show diff' }).click()
    await page.getByText('new layout').waitFor()
    await page.getByRole('button', { name: 'Show reviews' }).click()
    const reviewerLink = page.getByRole('link', { name: 'reviewer-1' })
    await reviewerLink.waitFor()
    await page.getByText('Ship it.').waitFor()
    const before = requests
    const refresh = page.getByRole('button', { name: 'Refresh' })
    await refresh.focus()
    await page.keyboard.press('Enter')
    await job.waitFor({ state: 'hidden' })
    await page.getByRole('status').getByText('1 of 2 pull requests').waitFor()
    assert.ok(requests > before)
    assert.ok(
      await refresh.evaluate((button) => button === document.activeElement),
      'refreshing keeps focus on the button',
    )
    await fileLink.waitFor({ state: 'hidden' })
    await reviewerLink.waitFor({ state: 'hidden' })
    await filter('codex-1', false).click()
    await page.reload()
    await filter('Failed only', true).waitFor()
    await filter('codex-1', true).waitFor()
    await page.getByRole('tab', { name: 'Issues' }).click()
    const assigned = page.getByRole('link', { name: 'Layout issue' })
    await assigned.waitFor()
    await filter('Unclaimed', false).click()
    await assigned.waitFor({ state: 'hidden' })
    await page.getByRole('link', { name: 'New issue' }).waitFor()
    await filter('codex-2', false).click()
    await filter('Unclaimed', false).waitFor()
    assert.equal(await assigned.getAttribute('href'), 'https://github.com/iray-tno/hozo/issues/4')
    await page.getByRole('tab', { name: 'Pull requests' }).click()
    await filter('Failed only', true).waitFor()
    await page.getByRole('textbox', { name: 'Public repository' }).fill('other/project')
    await page.getByRole('button', { name: 'Open repository' }).click()
    await other.waitFor()
    await page.reload()
    await page.getByRole('heading', { name: 'other/project' }).waitFor()
    await other.waitFor()
  })
}

/** Open the Web export and add a guest, as a visitor would. */
export function driveExpoWeb(browser, out, screenshots) {
  return visitExport(browser, out, path.join(screenshots, 'expo-web.png'), async (page, url) => {
    await page.goto(url)
    await page.getByRole('heading', { name: 'Who is coming?' }).waitFor()
    await page.getByRole('link', { name: 'Invite a guest' }).click()
    const form = page.getByRole('form', { name: 'Contact' })
    await form.waitFor()
    // `w-80`: Hozo's stylesheet arrived through Expo's export.
    assert.equal((await form.boundingBox()).width, 256)
    const send = page.getByRole('button', { name: 'Send' })
    await send.click()
    await page.getByText('Enter an email address.').waitFor()
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com')
    await send.click()
    await page.getByText('ada@example.com', { exact: true }).waitFor()
  })
}
