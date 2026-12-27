/**
 * Independent Web accessibility evaluator for the AI screen benchmark (#3044).
 *
 * Uses zero Hozo compiler internals or diagnostics in the score:
 *   1. Typechecks (`tsc --noEmit`) and builds (`vite build`) the workspace.
 *   2. Serves `dist/` locally and opens it in real headless Chromium.
 *   3. Runs `axe-core` in both `light` and `dark` colour schemes on the initial
 *      render and after each task interactive probe.
 *   4. Performs a real Playwright keyboard walk (`Tab` + `Escape`) to detect
 *      Tab-unreachable controls (e.g. `<div onClick>`), missing visible focus
 *      indicators, keyboard traps, and non-dismissible / unfocused dialogs.
 *   5. Runs declarative functional checks from `tasks.mjs`.
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveRepoPackageFile } from './workspaces.mjs'

const BROWSERS = [
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: benchmark script runs outside turbo cache
  process.env.CHROME_PATH,
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: benchmark script runs outside turbo cache
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean)

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

const WCAG_TAG_RE = /^wcag2(?:a|aa|1a|1aa|2aa)$/

export function findBrowserExecutable() {
  return BROWSERS.find((candidate) => existsSync(candidate)) ?? null
}

let cachedPlaywright
let cachedAxeSource

async function loadBrowserDeps() {
  if (!cachedPlaywright) {
    const pwEntry = resolveRepoPackageFile('playwright-core')
    const mod = await import(pathToFileURL(pwEntry).href)
    cachedPlaywright = mod.chromium ? mod : (mod.default ?? mod)
  }
  if (!cachedAxeSource) {
    const axePkg = resolveRepoPackageFile('axe-core/package.json')
    cachedAxeSource = readFileSync(path.join(path.dirname(axePkg), 'axe.min.js'), 'utf8')
  }
  return { chromium: cachedPlaywright.chromium, axeSource: cachedAxeSource }
}

function runWorkspaceCommand(workspaceDir, args, timeoutMs = 120000) {
  const result = spawnSync(process.execPath, args, {
    cwd: workspaceDir,
    encoding: 'utf8',
    timeout: timeoutMs,
  })
  return {
    ok: result.status === 0 && !result.error,
    status: result.status ?? 1,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim(),
  }
}

function startStaticServer(distDir) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const rel =
      url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const full = path.join(distDir, rel)
    try {
      const body = readFileSync(full)
      res.writeHead(200, {
        'content-type': MIME_TYPES[path.extname(full)] ?? 'application/octet-stream',
      })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end('not found')
    }
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve({
        server,
        url: `http://127.0.0.1:${addr.port}/`,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections()
            server.close(() => done())
          }),
      })
    })
  })
}

async function waitForPageSettled(page) {
  await page.waitForFunction(
    () => {
      const root = document.getElementById('root')
      return Boolean(root && root.childElementCount > 0)
    },
    undefined,
    { timeout: 10000 },
  )
  await page.evaluate(async () => {
    await document.fonts?.ready
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
}

async function runAxe(page, axeSource) {
  const hasAxe = await page.evaluate(() => typeof window.axe !== 'undefined')
  if (!hasAxe) {
    await page.addScriptTag({ content: axeSource })
  }
  const raw = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      resultTypes: ['violations'],
    })
    return results.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? 'moderate',
      help: v.help,
      tags: v.tags,
      nodeCount: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
      summaries: v.nodes.slice(0, 3).map((n) => n.failureSummary ?? ''),
    }))
  })
  const wcag = raw.filter((v) => v.tags.some((t) => WCAG_TAG_RE.test(t)))
  const bestPractice = raw.filter((v) => !v.tags.some((t) => WCAG_TAG_RE.test(t)))
  return { wcag, bestPractice }
}

/**
 * Real keyboard walk using Playwright's Tab key.
 * Captures resting styles BEFORE focusing anything, walks Tab across the page,
 * and checks reachability, visible focus indicators, and keyboard traps.
 */
async function runKeyboardWalk(page) {
  const inventory = await page.evaluate(() => {
    const INTERACTIVE_ROLES = new Set([
      'button',
      'link',
      'checkbox',
      'switch',
      'radio',
      'tab',
      'menuitem',
      'menuitemcheckbox',
      'menuitemradio',
      'option',
      'combobox',
      'slider',
      'spinbutton',
      'searchbox',
      'textbox',
    ])

    function isVisible(el) {
      const rect = el.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return false
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)
        return false
      return true
    }

    function isDisabled(el) {
      if (el.hasAttribute('disabled') || el.disabled === true) return true
      return false
    }

    function hasReactClickHandler(el) {
      for (const key of Object.keys(el)) {
        if (key.startsWith('__reactProps$')) {
          const props = el[key]
          if (
            props &&
            (typeof props.onClick === 'function' || typeof props.onMouseDown === 'function')
          )
            return true
        }
      }
      return typeof el.onclick === 'function' || el.hasAttribute('onclick')
    }

    function isNativeInteractive(el) {
      const tag = el.tagName.toLowerCase()
      if (tag === 'button' || tag === 'select' || tag === 'textarea' || tag === 'summary')
        return true
      if (tag === 'a' && el.hasAttribute('href')) return true
      if (tag === 'input' && el.getAttribute('type') !== 'hidden') return true
      return false
    }

    function isAriaInteractive(el) {
      const role = el.getAttribute('role')
      return Boolean(role && INTERACTIVE_ROLES.has(role.toLowerCase()))
    }

    function styleSnapshot(el) {
      const s = getComputedStyle(el)
      return {
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        outlineColor: s.outlineColor,
        boxShadow: s.boxShadow,
        borderTopColor: s.borderTopColor,
        borderBottomColor: s.borderBottomColor,
        borderLeftColor: s.borderLeftColor,
        borderRightColor: s.borderRightColor,
        backgroundColor: s.backgroundColor,
        textDecorationLine: s.textDecorationLine,
      }
    }

    function describe(el) {
      const tag = el.tagName.toLowerCase()
      const role = el.getAttribute('role')
      const label = (
        el.getAttribute('aria-label') ||
        el.innerText ||
        el.getAttribute('placeholder') ||
        ''
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 50)
      return `${tag}${role ? `[role=${role}]` : ''}${label ? `("${label}")` : ''}`
    }

    // Clear any stale ids
    for (const el of document.querySelectorAll('[data-bench-id]')) {
      el.removeAttribute('data-bench-id')
    }

    const candidates = []
    const seen = new Set()
    const all = [...document.querySelectorAll('body *')]

    for (const el of all) {
      if (!isVisible(el) || isDisabled(el)) continue
      const native = isNativeInteractive(el)
      const aria = isAriaInteractive(el)
      let clickableNonSemantic = false
      if (!native && !aria) {
        if (hasReactClickHandler(el)) {
          // Ignore wrapper containers that simply hold real interactive controls
          // unless this element itself has pointer cursor or no interactive descendant.
          const hasInteractiveChild = Boolean(
            el.querySelector(
              'button, a[href], input, select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"]',
            ),
          )
          const tag = el.tagName.toLowerCase()
          if (!hasInteractiveChild && tag !== 'label' && tag !== 'form') {
            clickableNonSemantic = true
          }
        }
      }
      if (!native && !aria && !clickableNonSemantic) continue
      // Skip elements whose closest interactive ancestor is already counted (e.g. icon inside button)
      let ancestor = el.parentElement
      let nestedInInteractive = false
      while (ancestor) {
        if (seen.has(ancestor)) {
          nestedInInteractive = true
          break
        }
        ancestor = ancestor.parentElement
      }
      if (nestedInInteractive) continue

      const id = `bench-${candidates.length}`
      el.setAttribute('data-bench-id', id)
      seen.add(el)
      const ancestorResting = []
      let wrap = el.parentElement
      for (let depth = 0; depth < 2 && wrap && wrap !== document.body; depth++) {
        ancestorResting.push(styleSnapshot(wrap))
        wrap = wrap.parentElement
      }
      candidates.push({
        id,
        description: describe(el),
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role'),
        clickableNonSemantic,
        tabIndex: el.tabIndex,
        restingStyle: styleSnapshot(el),
        ancestorResting,
      })
    }

    // Also count radio groups: in a radio group only one radio is in the Tab sequence
    // (the others are reached via Arrow keys, which is standard WCAG/APG behavior).
    const radioGroups = new Map()
    for (const c of candidates) {
      const el = document.querySelector(`[data-bench-id="${c.id}"]`)
      if (el && el.tagName.toLowerCase() === 'input' && el.type === 'radio' && el.name) {
        const list = radioGroups.get(el.name) ?? []
        list.push(c.id)
        radioGroups.set(el.name, list)
      }
      if (el && (el.getAttribute('role') === 'tab' || el.getAttribute('role') === 'radio')) {
        const group = el.closest('[role="tablist"], [role="radiogroup"]')
        if (group) {
          const key = `aria-${group.getAttribute('role')}-${[...document.querySelectorAll('[role="tablist"], [role="radiogroup"]')].indexOf(group)}`
          const list = radioGroups.get(key) ?? []
          list.push(c.id)
          radioGroups.set(key, list)
        }
      }
    }

    return { candidates, rovingGroups: [...radioGroups.values()] }
  })

  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })

  const maxTabs = Math.min(80, Math.max(30, inventory.candidates.length * 3))
  const reachedIds = new Set()
  const focusChecks = new Map()
  const keyboardTraps = []
  let prevId = null
  let sameCount = 0

  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab')
    const active = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body || el === document.documentElement) {
        return { isBody: true }
      }
      const snap = (node) => {
        const s = getComputedStyle(node)
        return {
          outlineStyle: s.outlineStyle,
          outlineWidth: s.outlineWidth,
          outlineColor: s.outlineColor,
          boxShadow: s.boxShadow,
          borderTopColor: s.borderTopColor,
          borderBottomColor: s.borderBottomColor,
          borderLeftColor: s.borderLeftColor,
          borderRightColor: s.borderRightColor,
          backgroundColor: s.backgroundColor,
          textDecorationLine: s.textDecorationLine,
        }
      }
      const ancestorFocused = []
      let wrap = el.parentElement
      for (let depth = 0; depth < 2 && wrap && wrap !== document.body; depth++) {
        ancestorFocused.push(snap(wrap))
        wrap = wrap.parentElement
      }
      return {
        isBody: false,
        benchId: el.getAttribute('data-bench-id'),
        tag: el.tagName.toLowerCase(),
        inputType:
          el.tagName.toLowerCase() === 'input'
            ? (el.getAttribute('type') ?? 'text').toLowerCase()
            : null,
        inDialog: Boolean(el.closest('[role="dialog"], [role="alertdialog"], dialog[open]')),
        focusedStyle: snap(el),
        ancestorFocused,
      }
    })

    if (active.isBody) {
      prevId = null
      sameCount = 0
      // Once we've reached controls and Tab exits to body, we completed the cycle
      if (reachedIds.size > 0) break
      continue
    }

    const isNativeCompositeInput =
      active.tag === 'input' &&
      ['time', 'date', 'datetime-local', 'month', 'week'].includes(active.inputType)
    const trapLimit = isNativeCompositeInput ? 6 : 2

    const key = active.benchId ?? `${active.tag}#${i}`
    if (key === prevId) {
      sameCount += 1
      if (sameCount >= trapLimit && !active.inDialog && inventory.candidates.length > 1) {
        keyboardTraps.push({
          element: key,
          reason: 'Focus stayed on the same element across repeated Tab presses outside a dialog',
        })
        break
      }
      // Native composite inputs (e.g. <input type="time">) have multiple internal
      // Tab stops on the same DOM element; keep tabbing until focus leaves it.
      continue
    }
    prevId = key
    sameCount = 0

    if (active.benchId) {
      if (reachedIds.has(active.benchId) && reachedIds.size >= 1) {
        // Cycled back to an already-visited element; stop walking.
        break
      }
      reachedIds.add(active.benchId)
      if (!focusChecks.has(active.benchId)) {
        focusChecks.set(active.benchId, {
          self: active.focusedStyle,
          ancestors: active.ancestorFocused ?? [],
        })
      }
    }
  }

  // Roving tabindex groups (radiogroup / tablist) are reachable if at least one
  // member in the group was reached by Tab.
  const rovingCovered = new Set()
  for (const group of inventory.rovingGroups) {
    if (group.some((id) => reachedIds.has(id))) {
      for (const id of group) rovingCovered.add(id)
    }
  }

  const unreachableControls = []
  const missingFocusIndicators = []

  for (const item of inventory.candidates) {
    if (!reachedIds.has(item.id) && !rovingCovered.has(item.id)) {
      unreachableControls.push({
        description: item.description,
        clickableNonSemantic: item.clickableNonSemantic,
      })
      continue
    }

    const focusPair = focusChecks.get(item.id)
    if (!focusPair) continue
    const focused = focusPair.self
    const resting = item.restingStyle
    const hasVisualFocusChange = (f, r, allowStaticOutline) => {
      const hasVisibleOutline =
        f.outlineStyle !== 'none' &&
        Number.parseFloat(f.outlineWidth) > 0 &&
        f.outlineColor !== 'rgba(0, 0, 0, 0)' &&
        f.outlineColor !== 'transparent'
      const outlineChanged =
        hasVisibleOutline &&
        (f.outlineStyle !== r.outlineStyle ||
          f.outlineWidth !== r.outlineWidth ||
          f.outlineColor !== r.outlineColor)
      const shadowChanged = f.boxShadow !== 'none' && f.boxShadow !== r.boxShadow
      const borderChanged =
        f.borderTopColor !== r.borderTopColor ||
        f.borderBottomColor !== r.borderBottomColor ||
        f.borderLeftColor !== r.borderLeftColor ||
        f.borderRightColor !== r.borderRightColor
      const bgChanged = f.backgroundColor !== r.backgroundColor
      const decoChanged = f.textDecorationLine !== r.textDecorationLine
      return (
        (allowStaticOutline && hasVisibleOutline) ||
        outlineChanged ||
        shadowChanged ||
        borderChanged ||
        bgChanged ||
        decoChanged
      )
    }

    const selfFocused = hasVisualFocusChange(focused, resting, true)
    // Composite inputs (e.g. SearchInput / PasswordInput / InputGroup) often draw
    // their focus ring on an immediate `focus-within:` wrapper around the <input>.
    const wrapperFocused = (focusPair.ancestors ?? []).some((ancF, idx) => {
      const ancR = item.ancestorResting?.[idx]
      return ancR ? hasVisualFocusChange(ancF, ancR, false) : false
    })

    if (!selfFocused && !wrapperFocused) {
      missingFocusIndicators.push({
        description: item.description,
      })
    }
  }

  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-bench-id]')) {
      el.removeAttribute('data-bench-id')
    }
  })

  return {
    interactiveCount: inventory.candidates.length,
    reachedCount: reachedIds.size,
    unreachableControls,
    missingFocusIndicators,
    keyboardTraps,
  }
}

async function performProbe(page, probe) {
  if (probe.action === 'click-text') {
    const matched = await page.evaluate((patternStr) => {
      const re = new RegExp(patternStr, 'i')
      const selector =
        'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], summary, label, input[type="submit"], input[type="button"], div, span'
      const els = [...document.querySelectorAll(selector)]
      // Prefer real interactive elements first, then fallback clickable elements
      const scored = []
      for (const el of els) {
        const rect = el.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        const style = getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden') continue
        if (el.hasAttribute('disabled')) continue
        const tag = el.tagName.toLowerCase()
        const role = el.getAttribute('role')
        const isSemantic =
          tag === 'button' || tag === 'a' || tag === 'summary' || tag === 'input' || Boolean(role)
        const label = (
          el.getAttribute('aria-label') ||
          el.innerText ||
          el.getAttribute('value') ||
          ''
        )
          .replace(/\s+/g, ' ')
          .trim()
        if (!label || !re.test(label)) continue
        // Avoid clicking a large parent container when a tighter child matches
        if (!isSemantic && label.length > 80) continue
        scored.push({ el, priority: isSemantic ? 0 : 1, len: label.length })
      }
      scored.sort((a, b) => a.priority - b.priority || a.len - b.len)
      const target = scored[0]?.el
      if (!target) return false
      target.click()
      return true
    }, probe.pattern)

    if (matched) {
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      )
    }
    return matched
  }

  if (probe.action === 'fill-first-input') {
    const locator = page
      .locator(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea',
      )
      .first()
    if ((await locator.count()) === 0) return false
    try {
      await locator.fill(probe.value ?? 'test', { timeout: 3000 })
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      )
      return true
    } catch {
      return false
    }
  }

  return false
}

async function checkOpenDialogKeyboard(page, probeName) {
  const dialogState = await page.evaluate(() => {
    const dialog = [
      ...document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]'),
    ].find((el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden'
      )
    })
    if (!dialog) return { open: false }
    const active = document.activeElement
    const focusInside = Boolean(active && (active === dialog || dialog.contains(active)))
    return { open: true, focusInside }
  })

  if (!dialogState.open) return []
  const issues = []
  if (!dialogState.focusInside) {
    issues.push({
      probe: probeName,
      code: 'dialog-focus-not-moved',
      detail: 'Opening a dialog did not move keyboard focus inside the dialog.',
    })
  }

  await page.keyboard.press('Escape')
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )

  const stillOpen = await page.evaluate(() => {
    return [
      ...document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]'),
    ].some((el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden'
      )
    })
  })
  if (stillOpen) {
    issues.push({
      probe: probeName,
      code: 'dialog-escape-no-dismiss',
      detail: 'Pressing Escape did not dismiss the open dialog.',
    })
  }
  return issues
}

async function runFunctionalChecks(page, url, checks) {
  const results = []
  for (const check of checks) {
    await page.goto(url, { waitUntil: 'load' })
    await waitForPageSettled(page)

    if (check.kind === 'min-controls') {
      const count = await page.evaluate(() => {
        const els = [
          ...document.querySelectorAll(
            'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="combobox"], [role="slider"]',
          ),
        ]
        return els.filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        }).length
      })
      results.push({
        description: check.description,
        kind: check.kind,
        passed: count >= (check.min ?? 1),
        detail: `found ${count} visible controls (min ${check.min ?? 1})`,
      })
      continue
    }

    if (check.kind === 'has-text-input') {
      const count = await page.evaluate(() => {
        const els = [
          ...document.querySelectorAll(
            'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, [role="textbox"], [role="searchbox"], [role="combobox"]',
          ),
        ]
        return els.filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        }).length
      })
      results.push({
        description: check.description,
        kind: check.kind,
        passed: count >= 1,
        detail: `found ${count} text input(s)`,
      })
      continue
    }

    if (check.kind === 'has-toggle') {
      const count = await page.evaluate(() => {
        const els = [
          ...document.querySelectorAll(
            'input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="switch"], [role="radio"]',
          ),
        ]
        return els.filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        }).length
      })
      results.push({
        description: check.description,
        kind: check.kind,
        passed: count >= 1,
        detail: `found ${count} toggle/checkbox/radio control(s)`,
      })
      continue
    }

    if (check.kind === 'interaction-changes-dom') {
      const before = await page.evaluate(() => ({
        text: document.body.innerText,
        htmlLen: document.body.innerHTML.length,
      }))
      const clicked = await performProbe(page, {
        action: 'click-text',
        pattern: check.clickPattern,
      })
      const after = await page.evaluate(() => ({
        text: document.body.innerText,
        htmlLen: document.body.innerHTML.length,
      }))
      const changed = after.text !== before.text || after.htmlLen !== before.htmlLen
      const patternMatches = check.expectPattern
        ? new RegExp(check.expectPattern, 'i').test(after.text)
        : true
      results.push({
        description: check.description,
        kind: check.kind,
        passed: clicked && changed && patternMatches,
        detail: !clicked
          ? `no clickable element matched /${check.clickPattern}/i`
          : !changed
            ? 'clicking element produced no visible DOM change'
            : !patternMatches
              ? `DOM changed, but text did not match /${check.expectPattern}/i`
              : 'interaction updated DOM as expected',
      })
    }
  }
  return results
}

/**
 * Evaluates a Web workspace (`web-plain` or `web-hozo`) against a benchmark task.
 */
export async function evaluateWebWorkspace(workspaceDir, task, options = {}) {
  const tscBin = path.join(workspaceDir, 'node_modules/typescript/bin/tsc')
  const viteBin = path.join(workspaceDir, 'node_modules/vite/bin/vite.js')

  const typecheck = runWorkspaceCommand(workspaceDir, [tscBin, '--noEmit'])
  const build = runWorkspaceCommand(workspaceDir, [viteBin, 'build'])

  if (!build.ok) {
    return {
      platform: 'web',
      compiled: false,
      typecheckPassed: typecheck.ok,
      buildPassed: false,
      rendered: false,
      typecheckError: typecheck.ok ? null : typecheck.output.slice(0, 4000),
      buildError: build.output.slice(0, 4000),
      pageErrors: [],
      functionalChecks: [],
      functionalPassed: 0,
      functionalTotal: task.functionalChecks?.length ?? 0,
      schemes: {},
      summary: null,
    }
  }

  const executablePath = options.executablePath ?? findBrowserExecutable()
  if (!executablePath) {
    throw new Error(
      '[eval-web] no Chromium/Chrome/Edge executable found. Set CHROME_PATH to run Web evaluations.',
    )
  }

  const { chromium, axeSource } = await loadBrowserDeps()
  const distDir = path.join(workspaceDir, 'dist')
  const staticServer = await startStaticServer(distDir)
  let browser

  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
      timeout: 30000,
    })

    const schemes = {}
    const allPageErrors = []
    let functionalChecks = []

    for (const scheme of ['light', 'dark']) {
      const context = await browser.newContext({
        colorScheme: scheme,
        viewport: { width: 1200, height: 900 },
      })
      const page = await context.newPage()
      page.setDefaultTimeout(10000)

      const pageErrors = []
      page.on('pageerror', (err) => pageErrors.push(err.message))

      await page.goto(staticServer.url, { waitUntil: 'load' })
      let rendered = true
      try {
        await waitForPageSettled(page)
      } catch (err) {
        rendered = false
        pageErrors.push(`Screen failed to mount: ${err.message}`)
      }

      let initialAxe = { wcag: [], bestPractice: [] }
      let keyboard = {
        interactiveCount: 0,
        reachedCount: 0,
        unreachableControls: [],
        missingFocusIndicators: [],
        keyboardTraps: [],
      }
      const probeResults = []
      const dialogKeyboardIssues = []

      if (rendered) {
        initialAxe = await runAxe(page, axeSource)
        keyboard = await runKeyboardWalk(page)

        for (const probe of task.interactiveProbes ?? []) {
          await page.goto(staticServer.url, { waitUntil: 'load' })
          await waitForPageSettled(page)
          const triggered = await performProbe(page, probe)
          let axe = { wcag: [], bestPractice: [] }
          if (triggered) {
            axe = await runAxe(page, axeSource)
            if (scheme === 'light') {
              const dialogIssues = await checkOpenDialogKeyboard(page, probe.name)
              dialogKeyboardIssues.push(...dialogIssues)
            }
          }
          probeResults.push({
            name: probe.name,
            triggered,
            wcag: axe.wcag,
            bestPractice: axe.bestPractice,
          })
        }

        if (scheme === 'light' && task.functionalChecks?.length) {
          functionalChecks = await runFunctionalChecks(
            page,
            staticServer.url,
            task.functionalChecks,
          )
        }
      }

      allPageErrors.push(...pageErrors.map((msg) => `${scheme}: ${msg}`))
      schemes[scheme] = {
        rendered,
        pageErrors,
        initialAxe,
        keyboard,
        probeResults,
        dialogKeyboardIssues,
      }
      await context.close()
    }

    const rendered = schemes.light.rendered && schemes.dark.rendered && allPageErrors.length === 0

    // Aggregate metrics across both schemes and initial + interactive states
    const wcagRuleIds = new Set()
    const bestPracticeRuleIds = new Set()
    let axeWcagViolationNodes = 0
    let axeBestPracticeViolationNodes = 0

    for (const scheme of ['light', 'dark']) {
      const s = schemes[scheme]
      const states = [
        s.initialAxe,
        ...s.probeResults.map((p) => ({ wcag: p.wcag, bestPractice: p.bestPractice })),
      ]
      for (const state of states) {
        for (const v of state.wcag) {
          wcagRuleIds.add(v.id)
          axeWcagViolationNodes += v.nodeCount
        }
        for (const v of state.bestPractice) {
          bestPracticeRuleIds.add(v.id)
          axeBestPracticeViolationNodes += v.nodeCount
        }
      }
    }

    // Unreachable controls and keyboard traps are structural DOM properties; use light scheme
    // (taking max across light/dark in case a scheme hides something)
    const unreachableControlsCount = Math.max(
      schemes.light.keyboard.unreachableControls.length,
      schemes.dark.keyboard.unreachableControls.length,
    )
    const missingFocusIndicatorsCount =
      schemes.light.keyboard.missingFocusIndicators.length +
      schemes.dark.keyboard.missingFocusIndicators.length
    const keyboardTrapsCount = Math.max(
      schemes.light.keyboard.keyboardTraps.length,
      schemes.dark.keyboard.keyboardTraps.length,
    )
    const dialogKeyboardIssuesCount = schemes.light.dialogKeyboardIssues.length

    const functionalPassed = functionalChecks.filter((c) => c.passed).length
    const functionalTotal = task.functionalChecks?.length ?? 0

    return {
      platform: 'web',
      compiled: typecheck.ok && build.ok,
      typecheckPassed: typecheck.ok,
      buildPassed: build.ok,
      rendered,
      typecheckError: typecheck.ok ? null : typecheck.output.slice(0, 4000),
      buildError: null,
      pageErrors: allPageErrors,
      functionalChecks,
      functionalPassed,
      functionalTotal,
      schemes,
      summary: {
        axeWcagViolationNodes,
        axeWcagViolationRules: [...wcagRuleIds].sort(),
        axeBestPracticeViolationNodes,
        axeBestPracticeViolationRules: [...bestPracticeRuleIds].sort(),
        unreachableControlsCount,
        missingFocusIndicatorsCount,
        keyboardTrapsCount,
        dialogKeyboardIssuesCount,
        totalPrimaryIssues:
          axeWcagViolationNodes +
          unreachableControlsCount +
          missingFocusIndicatorsCount +
          keyboardTrapsCount +
          dialogKeyboardIssuesCount,
      },
    }
  } finally {
    await browser?.close()
    await staticServer.close()
  }
}
