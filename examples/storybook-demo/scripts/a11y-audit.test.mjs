import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { captureAuditState } from '../../../scripts/browser-audit-diagnostics.mjs'
import { auditPage, waitForSettledStory } from './a11y-audit.mjs'
import { createAuditReport, runAuditCatalogue, summarizeAudit } from './a11y-catalogue.mjs'

const executablePath = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI must run the browser regressions')
const axeSource = readFileSync(fileURLToPath(import.meta.resolve('axe-core/axe.min.js')), 'utf8')
let browser
let readerSource
before(async () => {
  if (executablePath) {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
    })
    const bundle = await build({
      stdin: {
        contents: [
          "import { virtual } from '@guidepup/virtual-screen-reader/browser.js'",
          "import { walk } from './utterance-walk.mjs'",
          "import { waitForSettledStory } from './a11y-audit.mjs'",
          'window.__hozoVirtual = virtual',
          'window.__hozoWalk = walk',
          'window.__hozoStoryReady = waitForSettledStory',
        ].join('\n'),
        resolveDir: fileURLToPath(new URL('.', import.meta.url)),
      },
      bundle: true,
      platform: 'browser',
      format: 'iife',
      write: false,
    })
    readerSource = bundle.outputFiles[0].text
  }
})

test('a delayed story is read after readiness, not approved as an empty finished traversal', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent('<div id="storybook-root"></div>')
    await page.addScriptTag({ content: readerSource })
    const empty = await page.evaluate(async () => {
      await __hozoVirtual.start({ container: document.getElementById('storybook-root'), window })
      const result = await __hozoWalk(__hozoVirtual, 400)
      await __hozoVirtual.stop()
      return result
    })
    assert.equal(empty.finished, true)
    assert.deepEqual(empty.log, [])
    const rendered = await page.evaluate(async () => {
      setTimeout(() => {
        document.getElementById('storybook-root').innerHTML = '<h2>Preferences</h2>'
      }, 650)
      await __hozoStoryReady(2500)
      await __hozoVirtual.start({ container: document.getElementById('storybook-root'), window })
      const result = await __hozoWalk(__hozoVirtual, 400)
      await __hozoVirtual.stop()
      return result
    })
    assert.equal(rendered.finished, true)
    assert.ok(rendered.log.includes('heading, Preferences, level 2'))
  } finally {
    await page.close()
  }
})
after(async () => {
  await browser?.close()
})

const content = `<style>
body { background: #f8fafc }
#panel { background: #fff; color: #475569; padding: 24px }
@media (prefers-color-scheme: dark) { #panel { background: #0f172a; color: #cbd5e1 } }
</style><div id="storybook-root"><div id="panel"><p>Shipping takes two days.</p></div></div>`

test('a late story is audited once its content is there, not while it is still empty', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  const render = async () => {
    await page.setContent(content)
    await page.evaluate(() => {
      setTimeout(() => {
        document.getElementById('panel').insertAdjacentHTML('beforeend', '<button></button>')
      }, 1500)
    })
  }
  const rules = (result) => result.found.map((violation) => violation.rule)
  try {
    await render()
    assert.deepEqual(rules(await auditPage(page, axeSource)), [], 'it passes while it is empty')
    await render()
    const late = { selectors: ['button'] }
    const result = await auditPage(page, axeSource, 10000, () => {}, late)
    assert.deepEqual(rules(result), ['button-name'])
  } finally {
    await page.close()
  }
})

for (const scheme of ['light', 'dark']) {
  test(`a ${scheme} entrance is audited at its final colours, without restyling it`, {
    skip: !executablePath,
  }, async () => {
    const page = await browser.newPage({ colorScheme: scheme })
    try {
      await page.setContent(content)
      // Hold a finite entrance mid-fade: the same blended-colour failure the
      // virtual-time driver reported, made deterministic rather than retried.
      await page.evaluate(() => {
        window.entrance = document
          .getElementById('panel')
          .animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 800, fill: 'both' })
        entrance.pause()
        entrance.currentTime = 100
      })
      await page.addScriptTag({ content: `${axeSource}\nwindow.__hozoAuditAxe = window.axe;` })
      const midFade = await page.evaluate(
        async () =>
          (await __hozoAuditAxe.run(document.getElementById('storybook-root'))).violations,
      )
      assert.ok(midFade.some((violation) => violation.id === 'color-contrast'))
      await page.evaluate(() => entrance.play())
      const result = await auditPage(page, axeSource)
      assert.equal(result.dark, scheme === 'dark')
      assert.deepEqual(result.found, [])
      assert.equal(
        await page.locator('#panel').evaluate((element) => getComputedStyle(element).opacity),
        '1',
      )
      assert.equal(await page.evaluate(() => entrance.effect.getTiming().duration), 800)
    } finally {
      await page.close()
    }
  })
}

test('a persistent contrast defect still fails after readiness', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage({ colorScheme: 'light' })
  try {
    await page.setContent(`${content}<style>#panel { color: #ddd }</style>`)
    const result = await auditPage(page, axeSource)
    const failure = result.found.find((violation) => violation.rule === 'color-contrast')
    assert.ok(failure)
    assert.match(failure.details, /insufficient color contrast/)
  } finally {
    await page.close()
  }
})

test('a real axe defect still fails the serial catalogue in both colour schemes', {
  skip: !executablePath,
}, async () => {
  const report = createAuditReport(['bad-contrast'])
  await runAuditCatalogue(report, async (scheme) => {
    const page = await browser.newPage({ colorScheme: scheme })
    return {
      close: () => page.close(),
      async audit(_id, onStage) {
        await page.setContent(
          `${content}<style>#panel { background: #fff !important; color: #ddd !important }</style>`,
        )
        return auditPage(page, axeSource, 10000, onStage)
      },
    }
  })
  const verdict = summarizeAudit(report)
  assert.equal(verdict.passed, false)
  assert.equal(verdict.complete, true)
  assert.equal(verdict.audited, 2)
  assert.equal(verdict.errors.length, 0)
  assert.equal(verdict.notRun.length, 0)
  assert.deepEqual(
    new Set(
      verdict.fresh.filter((entry) => entry.rule === 'color-contrast').map((entry) => entry.scheme),
    ),
    new Set(['light', 'dark']),
  )
})

test('a browser batch timeout cancels a stuck preparation without inventing axe violations', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage({ colorScheme: 'light' })
  try {
    await page.setContent(content)
    await page.evaluate(() => {
      document
        .getElementById('panel')
        .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800 })
        .pause()
    })
    const report = createAuditReport(['stuck', 'unvisited'], {
      batchSize: 2,
      batchTimeoutMs: 150,
      catalogueTimeoutMs: 5000,
    })
    let dispatched = 0
    await runAuditCatalogue(report, async () => ({
      close: () => page.close(),
      audit: async (_id, onStage) => {
        dispatched++
        return auditPage(page, axeSource, 10000, onStage)
      },
    }))
    const verdict = summarizeAudit(report)
    assert.equal(verdict.passed, false)
    assert.equal(verdict.audited, 0)
    assert.equal(verdict.violations, 0)
    assert.equal(verdict.errors[0].stage, 'preparation')
    assert.equal(verdict.notRun.length, 3)
    assert.equal(dispatched, 1)
    assert.equal(report.errors[0].kind, 'batch-timeout')
  } finally {
    await page.close()
  }
})

test('the actual CLI persists and distinguishes genuine findings from execution errors', {
  skip: !executablePath,
  timeout: 90000,
}, async (context) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'hozo-a11y-cli-'))
  // This exact mkdtemp result contains only this fixture and its audit evidence.
  context.after(() => rmSync(directory, { recursive: true, force: true }))
  writeFileSync(
    path.join(directory, 'iframe.html'),
    `<!doctype html>
    <style>body {background: white; color: black; font: 16px Arial} .bad {color: #ddd}</style>
    <div id="storybook-root"></div><script>
      const id = new URL(location.href).searchParams.get('id')
      document.getElementById('storybook-root').innerHTML = '<p class="' + (id === 'contrast' ? 'bad' : '') + '">Audit fixture</p>'
      if (id === 'ui-datagrid--default') {
        const root = document.getElementById('storybook-root')
        root.innerHTML = '<button>Row 1 Seats: 5</button><div role="status"></div>'
        root.querySelector('button').onclick = () => {
          const input = document.createElement('input')
          input.setAttribute('aria-label', 'Edit row 1 Seats')
          root.append(input)
          input.onkeydown = event => {
            if (event.key === 'Enter' && input.value === '0')
              root.querySelector('[role=status]').innerHTML = '<span class="bad">Seats must be at least 1.</span>'
          }
        }
      }
      if (id === 'runtime-error') throw new Error('deliberate fixture render error')
    </script>`,
  )
  const run = async (ids) => {
    writeFileSync(
      path.join(directory, 'index.json'),
      JSON.stringify({ entries: Object.fromEntries(ids.map((id) => [id, { id, type: 'story' }])) }),
    )
    let failure
    let output
    try {
      output = await promisify(execFile)(
        process.execPath,
        [fileURLToPath(new URL('./check-a11y.mjs', import.meta.url)), directory],
        {
          env: { ...process.env, CHROME_PATH: executablePath },
          timeout: 45000,
        },
      )
    } catch (error) {
      failure = error
      output = error
    }
    return {
      failure,
      output,
      report: JSON.parse(readFileSync(path.join(directory, '_a11y-result.json'), 'utf8')),
    }
  }
  const clean = await run(['clean'])
  assert.equal(clean.failure, undefined)
  assert.equal(clean.report.verdict.passed, true)
  assert.equal(clean.report.verdict.audited, 2)
  assert.match(clean.output.stdout, /2\/2 story\/scheme cases audited/)
  const bad = await run(['contrast', 'runtime-error', 'ui-datagrid--default'])
  assert.equal(bad.failure.code, 1)
  assert.equal(bad.report.verdict.passed, false)
  assert.equal(bad.report.verdict.audited, 6)
  assert.equal(bad.report.verdict.errors.length, 2)
  assert.equal(bad.report.verdict.notRun.length, 0)
  for (const id of ['contrast', 'ui-datagrid--default#invalid-seats']) {
    assert.deepEqual(
      bad.report.verdict.fresh
        .filter((finding) => finding.id === id && finding.rule === 'color-contrast')
        .map((finding) => finding.scheme),
      ['light', 'dark'],
    )
  }
  assert.ok(!bad.report.verdict.fresh.some((finding) => finding.id === 'ui-datagrid--default'))
  assert.ok(bad.report.verdict.fresh.every((finding) => finding.impact !== 'error'))
  const failedRender = bad.report.cases.filter((entry) => entry.id === 'runtime-error')
  for (const entry of failedRender) {
    assert.equal(entry.diagnostics.browser.rootChildren, 1)
    assert.equal(entry.diagnostics.browser.phase, 'settled')
    assert.ok(Array.isArray(entry.diagnostics.requests.pending))
  }
  assert.match(bad.output.stderr, /execution error: runtime-error/)
  assert.match(bad.output.stderr, /failure state:/)
  assert.match(bad.output.stderr, /actual axe violation/)

  // A gradient needs manual review. A scan with no violations alone would
  // report a false pass even though axe could not determine the background.
  const iframe = path.join(directory, 'iframe.html')
  writeFileSync(
    iframe,
    readFileSync(iframe, 'utf8').replace(
      '.bad {color: #ddd}',
      '.bad {background: linear-gradient(white, black)}',
    ),
  )
  const incomplete = await run(['ui-datagrid--default'])
  assert.equal(incomplete.failure.code, 1)
  assert.equal(incomplete.report.verdict.violations, 0)
  assert.equal(incomplete.report.verdict.errors.length, 2)
  for (const entry of incomplete.report.verdict.errors) {
    assert.equal(entry.id, 'ui-datagrid--default#invalid-seats')
    assert.match(entry.error, /could not determine the contrast/)
  }
})

test('a paused finite entrance retains its state and still fails within the original bound', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(content)
    await page.evaluate(() => {
      window.entrance = document
        .getElementById('panel')
        .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800 })
      entrance.pause()
    })
    let frozen
    await assert.rejects(auditPage(page, axeSource, 100), (error) => {
      assert.match(error.message, /story did not settle/)
      const state = error.diagnostics.browser
      assert.ok(['frames', 'animations'].includes(state.phase), JSON.stringify(state))
      assert.ok(state.animations.some((animation) => animation.playState === 'paused'))
      assert.equal(state.rootPresent, true)
      frozen = state.stateAtFailure
      assert.ok(frozen.animations.some((animation) => animation.playState === 'paused'))
      assert.equal(frozen.rootChildren, 1)
      return true
    })
    await page.evaluate(() => entrance.finish())
    await page.waitForFunction(() => window.__hozoAuditPreparation.phase === 'settled')
    const late = await captureAuditState(page)
    assert.equal(late.animationCount, 0)
    assert.deepEqual(late.stateAtFailure, frozen)
  } finally {
    await page.close()
  }
})

test('a missing story cannot pass as an empty accessibility tree', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent('<div id="storybook-root"></div>')
    let frozen
    await assert.rejects(auditPage(page, axeSource, 100), (error) => {
      assert.match(error.message, /story did not settle/)
      assert.equal(error.diagnostics.browser.phase, 'root')
      assert.equal(error.diagnostics.browser.rootChildren, 0)
      frozen = error.diagnostics.browser.stateAtFailure
      assert.equal(frozen.phase, 'root')
      assert.equal(frozen.rootChildren, 0)
      assert.ok(frozen.elapsedMs >= 100)
      assert.ok(frozen.phaseElapsedMs >= 100)
      return true
    })
    // A late render cannot rewrite which wait actually reached its deadline.
    await page.evaluate(() => {
      document.getElementById('storybook-root').innerHTML = '<p>Late</p>'
    })
    await page.waitForFunction(() => window.__hozoAuditPreparation.phase === 'settled')
    const late = await captureAuditState(page)
    assert.equal(late.phase, 'root')
    assert.equal(late.phaseAtCapture, 'settled')
    assert.equal(late.rootChildren, 1)
    assert.deepEqual(late.stateAtFailure, frozen)
    assert.ok(late.captureDelayMs >= 0)
  } finally {
    await page.close()
  }
})

test('a withheld frame is distinguished from a missing root or finite animation at failure', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(content)
    await page.evaluate(() => {
      window.requestAnimationFrame = () => 1
    })
    await assert.rejects(auditPage(page, axeSource, 100), (error) => {
      const state = error.diagnostics.browser.stateAtFailure
      assert.equal(state.phase, 'frames')
      assert.equal(state.rootChildren, 1)
      assert.equal(state.fonts, 'loaded')
      assert.equal(state.animationCount, 0)
      assert.equal(state.framesRequested, 1)
      assert.equal(state.framesCompleted, 0)
      return true
    })
  } finally {
    await page.close()
  }
})

test('font and stylesheet loading at failure survive their later completion', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  try {
    await page.setContent(content)
    await page.route('http://audit.test/*', async (route) => {
      await gate
      if (route.request().url().endsWith('.woff2')) await route.abort()
      else await route.fulfill({ contentType: 'text/css', body: '#panel { padding: 24px }' })
    })
    const requested = Promise.all([
      page.waitForRequest('http://audit.test/font.woff2'),
      page.waitForRequest('http://audit.test/delayed.css'),
    ])
    await page.evaluate(() => {
      const font = new FontFace('AuditDeferred', 'url(http://audit.test/font.woff2)')
      document.fonts.add(font)
      document.getElementById('panel').style.fontFamily = 'AuditDeferred'
      font.load().catch(() => {})
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'http://audit.test/delayed.css'
      document.head.append(link)
    })
    await requested
    let frozen
    await assert.rejects(auditPage(page, axeSource, 100), (error) => {
      frozen = error.diagnostics.browser.stateAtFailure
      assert.equal(frozen.phase, 'fonts')
      assert.equal(frozen.fonts, 'loading')
      assert.deepEqual(frozen.stylesheets, [
        { url: 'http://audit.test/delayed.css', loaded: false },
      ])
      return true
    })
    release()
    await page.waitForFunction(() => window.__hozoAuditPreparation.phase === 'settled')
    const late = await captureAuditState(page)
    assert.equal(late.fonts, 'loaded')
    assert.equal(late.stylesheets[0].loaded, true)
    assert.deepEqual(late.stateAtFailure, frozen)
  } finally {
    release()
    await page.close()
  }
})

test('an unavailable renderer produces explicit missing evidence without blocking failure reporting', async () => {
  assert.deepEqual(await captureAuditState({ evaluate: () => new Promise(() => {}) }), {
    captureError: 'browser state capture exceeded 1000ms',
  })
  assert.deepEqual(
    await captureAuditState({
      evaluate: async () => {
        throw new Error('closed page')
      },
    }),
    {
      captureError: 'closed page',
    },
  )
})

test('the hidden Storybook error template is not mistaken for a render failure', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(
      '<div class="sb-errordisplay" hidden></div><div id="storybook-root"></div>',
    )
    await page.evaluate(() => {
      setTimeout(() => {
        document.getElementById('storybook-root').innerHTML = '<p>Rendered</p>'
      }, 50)
    })
    await page.evaluate(waitForSettledStory, 1000)
  } finally {
    await page.close()
  }
})

test('an active Storybook error is reported rather than audited as an empty tree', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(
      '<body class="sb-show-errordisplay"><div class="sb-errordisplay">Render failed</div><div id="storybook-root"></div></body>',
    )
    await assert.rejects(page.evaluate(waitForSettledStory, 1000), /Storybook failed to render/)
  } finally {
    await page.close()
  }
})

test('a decorative infinite spinner remains running without blocking the audit', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(`${content}<div aria-hidden="true" id="spinner"></div>`)
    await page.evaluate(() => {
      window.spinnerAnimation = document
        .getElementById('spinner')
        .animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], {
          duration: 800,
          iterations: Infinity,
        })
    })
    await page.evaluate(waitForSettledStory, 1000)
    assert.equal(await page.evaluate(() => spinnerAnimation.playState), 'running')
  } finally {
    await page.close()
  }
})
