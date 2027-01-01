// Measures what every other check here is blind to: how big a control is, and
// whether anything happens when it takes focus.
//
// The three checks beside this one read three things that are not the page as
// drawn. `check-a11y.mjs` runs axe over the accessibility tree.
// `check-utterances.mjs` reads what a screen reader says. `tokens.test.ts` in
// `@hozo/ui` reads class lists out of the source. A pseudo-element is in none
// of those by design, and neither is a bounding box.
//
// So appearance has been unchecked, and it has cost three bugs in one week --
// all three found by hand, one of them shipped twice:
//
//   * `Switch`'s knob was a flex child after the label, 96px from the track it
//     belonged in (#677).
//   * `Accordion`'s chevron pointed right when closed and opened to the left,
//     while the comment above it said down and up (#674).
//   * Every `data-[x=y]` rule in the project emitted no CSS at all, so three
//     components' states were absent from the output (#676, #679).
//
// Each was found by opening a browser and reading `getComputedStyle` or a
// rectangle. That is thirty lines of harness, so here it is as a check.
//
// ## What it asks
//
// **Target size, WCAG 2.5.8.** Every pointer target is at least 24 by 24 CSS
// pixels. The exceptions are real and two of them are implemented: a target
// whose size is set by the line it sits in (*Inline*), and one the user agent
// draws (*User agent control*). The other three -- *Spacing*, *Equivalent* and
// *Essential* -- are judgements rather than measurements, so they are entries
// in `KNOWN` with a reason instead of a rule here.
//
// **An explicit focus indicator**, which is this repository's rule and not
// WCAG's. Every focusable element is matched by a `:focus`, `:focus-visible` or
// ancestor `:focus-within` rule in the built stylesheets that changes an
// outline, a ring or a shadow.
//
// The distinction is worth being exact about, because the first version of this
// check was labelled 2.4.7 and that was wrong. Chrome's own stylesheet draws a
// ring for `:focus-visible`, and nothing here removes it globally -- so an
// element with no rule of its own is AA-conformant. What it is not is
// *designed*: the browser's ring is whatever the browser has, over whatever
// background the page put under it. `@hozo/ui` holds itself to the stricter rule
// already (`tokens.test.ts`: a class list that styles hover carries the ring),
// and this asks the catalogue the same question.
//
// The genuine 2.4.7 failure is narrower -- removing the user-agent ring and
// replacing it with nothing. `focus:outline-none` beside a `box-shadow` is a
// replacement and passes, which is why plain `:focus` counts and why a shadow
// counts as drawing.
//
// Read out of `document.styleSheets` and tested with `element.matches`, rather
// than by focusing the element and diffing its computed style: `.focus()` sets
// `:focus-visible` on a text input and not on a button, and `{ focusVisible:
// true }` did not change that in a headless frame -- both measured. A check
// resting on that heuristic would be measuring Chrome rather than the page.
//
// Both questions are asked of the page a visitor gets, which is the half the
// source-level rules in `@hozo/ui` cannot reach: a class list can carry
// `focus-visible:outline-hozo-focus` and still emit nothing, which is exactly
// what #679 was.

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { waitForAppearanceStory, withAppearanceStory } from './appearance-readiness.mjs'
import { appearanceRules } from './appearance-rules.mjs'
import { hasArrived, LATE_STORIES, LATE_STORY_MS } from './late-stories.mjs'

const STATIC = path.resolve(process.argv[2] ?? 'storybook-static')

/** Where a browser might be, per platform. Nothing is installed for this. */
const BROWSERS = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean)

const browser = BROWSERS.find((candidate) => existsSync(candidate))
if (!browser) {
  // Skipped without one, and never in CI -- the same bargain `check-a11y.mjs`
  // makes, for the same reason: a check that quietly does nothing where it
  // matters is the failure this repository keeps finding in its own
  // measurements.
  if (process.env.CI) {
    console.error('[appearance] no browser found, and CI must run this. Set CHROME_PATH.')
    process.exit(1)
  }
  console.log('[appearance] no browser found; skipping. Set CHROME_PATH to run this locally.')
  process.exit(0)
}

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

/**
 * Findings that are open decisions rather than regressions, by `story/rule`, or
 * by `story/rule/name` for one control among others that must still pass.
 *
 * Checked in both directions like `check-a11y.mjs`'s list: an entry that stops
 * firing fails the run and asks to be deleted. Each one says which WCAG
 * exception it is claiming, because "it looks fine" is not one of them.
 *
 * It was empty from the day it was needed until the check began to wait for a
 * map: the first run held 130 (#685), the catalogue's own class lists fixed 129
 * of them (#692), and the last one was a control `@hozo/three` clipped to
 * nothing with no prop to reach it -- which is now revealed when focus arrives
 * (#689).
 */
const KNOWN = {
  'maps-map--default/target-size/MapLibre':
    'Spacing: a 24px circle on this attribution link, which maplibre-gl draws, meets no other target',
  'maps-map--default/focus-visible':
    "the browser's own ring, on the white panels of maplibre-gl and of @hozo/maps, which ships no stylesheet to write a rule in",
  'media-canvas--default/focus-visible':
    'the controls are clipped, so a ring on them could not be seen; `Canvas` draws one in the picture, and `canvas-focus-ring.test.mjs` presses Tab and looks for it',
  // By name, so that the buttons around the map must still draw their own.
  'media-canvas--viewport/focus-visible/Park':
    'the same clipped controls, with the ring in the picture; `canvas-focus-ring.test.mjs` looks for it under a moved camera too',
  'media-canvas--viewport/focus-visible/Museum':
    'the same clipped controls, with the ring in the picture; `canvas-focus-ring.test.mjs` looks for it under a moved camera too',
  'media-canvas--viewport/focus-visible/Pier':
    'the same clipped controls, with the ring in the picture; `canvas-focus-ring.test.mjs` looks for it under a moved camera too',
  'ui-inputgroup--default/focus-visible/INPUT':
    'the group around the field draws it from state, not from a `:focus` rule; `input-group.test.mjs` asks Chrome when that state is on',
  'ui-inputgroup--right-to-left/focus-visible/INPUT':
    'the group around the field draws it from state, not from a `:focus` rule; `input-group.test.mjs` asks Chrome when that state is on',
  // The same group, inside PasswordInput and SearchInput (#2931).
  'ui-passwordsearch--password/focus-visible/INPUT':
    'the group around the field draws it from state, not from a `:focus` rule; `input-group.test.mjs` asks Chrome when that state is on',
  'screens-sign-in--default/focus-visible/INPUT':
    'PasswordInput draws its outline on the group from React state. check-sign-in.mjs tabs through both fields and checks their computed outlines in Chrome.',
  'ui-passwordsearch--search/focus-visible/Search projects':
    'the group around the field draws it from state, not from a `:focus` rule; `input-group.test.mjs` asks Chrome when that state is on',
  'ui-passwordsearch--search/focus-visible/Search people':
    'the group around the field draws it from state, not from a `:focus` rule; `input-group.test.mjs` asks Chrome when that state is on',
  'screens-search-list--default/focus-visible/Search items':
    'SearchInput draws the outline on its group from React state. check-search-list.mjs verifies the computed outline in Chrome.',
}

const index = JSON.parse(readFileSync(path.join(STATIC, 'index.json'), 'utf8'))
const ids = Object.values(index.entries)
  .filter((entry) => entry.type === 'story')
  .map((entry) => entry.id)

const runner = path.join(STATIC, '__appearance.html')
writeFileSync(
  runner,
  `<!doctype html><body><pre id="out"></pre><div id="stories"></div>
<script>
const IDS = ${JSON.stringify(ids)}
const LATE_STORIES = ${JSON.stringify(LATE_STORIES)}
const hasArrived = ${hasArrived.toString()}
const waitForAppearanceStory = ${waitForAppearanceStory.toString()}
const withAppearanceStory = ${withAppearanceStory.toString()}

const appearanceRules = ${appearanceRules.toString()}

async function run() {
  const container = document.getElementById('stories')
  const found = []
  for (const id of IDS) {
    const late = LATE_STORIES[id]
    try {
      await withAppearanceStory(container, id, (doc) => {
        const root = doc.getElementById('storybook-root') || doc.body
        const { targets, readFocus, ringed, undersized } = appearanceRules(doc)
        // The check's own premise, asserted per story. A page with no
        // \`:focus-visible\` rule at all is a check that has stopped reading the
        // stylesheets -- which is how the first version of this failed, silently
        // and in the direction of reporting 151 problems that were not there.
        if (!readFocus) {
          found.push({ id, rule: 'no-rules-read', where: '', name: '',
            detail: 'the page has no :focus-visible rule; the check cannot be trusted here' })
          return
        }
        for (const el of root.querySelectorAll(targets)) {
          const box = el.getBoundingClientRect()
          // Hidden is not undersized: a closed dialog's buttons are 0x0 and are
          // nobody's target until it opens.
          if (box.width === 0 && box.height === 0) continue
          const name = (el.getAttribute('aria-label') || el.textContent || el.tagName)
            .trim().slice(0, 40)
          const where = el.tagName.toLowerCase() + (el.getAttribute('role') ? '[role=' + el.getAttribute('role') + ']' : '')
          if (undersized(el, box)) {
            found.push({ id, rule: 'target-size', where, name,
              detail: Math.round(box.width) + 'x' + Math.round(box.height) })
          }
          // Focus: only elements that can take it.
          const focusable = el.tabIndex >= 0 && !el.disabled
          if (focusable && !ringed(el)) {
            found.push({ id, rule: 'focus-visible', where, name, detail: 'no rule draws one' })
          }
        }
      }, late && { timeout: ${LATE_STORY_MS}, arrived: (doc) => hasArrived(doc, late) })
    } catch (error) {
      found.push({ id, rule: 'error', where: '', name: '', detail: error.message })
    }
  }
  document.getElementById('out').textContent = 'HOZO_APPEARANCE ' + JSON.stringify({ stories: IDS.length, found })
}
run()
</script></body>`,
)

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')
  const file = path.join(
    STATIC,
    url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname),
  )
  try {
    const body = readFileSync(file)
    response.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    })
    response.end(body)
  } catch {
    response.writeHead(404)
    response.end('not found')
  }
})

let cleaned = false
function cleanup() {
  if (cleaned) return
  cleaned = true
  server.close()
  rmSync(runner, { force: true })
}
process.on('exit', cleanup)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    cleanup()
    process.exit(1)
  })
}

await new Promise((resolve) => server.listen(0, resolve))
let browserProcess
try {
  // Virtual timers can exhaust the loading deadline while the renderer is
  // still processing a frame. Readiness and measurement use the same real
  // clock here, as they do in the axe audit.
  browserProcess = await chromium.launch({
    executablePath: browser,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  // Light, because geometry does not change with the scheme and a focus
  // *rule* exists in both. `check-a11y.mjs` is the one that has to ask
  // twice, because contrast does change.
  const page = await browserProcess.newPage({
    colorScheme: 'light',
    // Fit the unchanged 1200x900 frame, as the utterance driver does.
    viewport: { width: 1280, height: 1024 },
  })
  await page.goto(`http://localhost:${server.address().port}/__appearance.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 5000,
  })
  await page.waitForFunction(
    () => document.getElementById('out')?.textContent.startsWith('HOZO_APPEARANCE '),
    null,
    { timeout: 120000 },
  )
  const result = await page.locator('#out').textContent()
  const { stories, found } = JSON.parse(result.slice('HOZO_APPEARANCE '.length))
  writeFileSync(
    path.join(STATIC, '_appearance-result.json'),
    `${JSON.stringify({ stories, found, browser: browserProcess.version() }, null, 2)}\n`,
  )
  const keys = ({ id, rule, name }) => [`${id}/${rule}`, `${id}/${rule}/${name}`]
  const fresh = found.filter((finding) => !keys(finding).some((key) => key in KNOWN))
  const seen = new Set(found.flatMap(keys))

  const stale = Object.entries(KNOWN).filter(([entry]) => !seen.has(entry))
  if (stale.length > 0) {
    console.error('[appearance] these no longer fire and should leave KNOWN:\n')
    for (const [entry, why] of stale) console.error(`  ${entry}  (${why})`)
    process.exitCode = 1
  } else if (fresh.length === 0) {
    const held = found.length
    console.log(
      `[appearance] ${stories} stories, every target 24px and every focusable element has a ring` +
        (held > 0 ? ` (${held} held in KNOWN)` : ''),
    )
  } else {
    console.error(`[appearance] ${fresh.length} finding(s) across ${stories} stories:\n`)
    for (const finding of fresh) {
      console.error(
        `  ${finding.id}\n    ${finding.rule} on ${finding.where} "${finding.name}"` +
          `\n    ${finding.detail}`,
      )
    }
    process.exitCode = 1
  }
} catch (error) {
  console.error(`[appearance] the browser failed to run: ${error.message}`)
  process.exitCode = 1
} finally {
  await browserProcess?.close()
  cleanup()
}
