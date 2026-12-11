import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI requires sortable list browser coverage')

// A controlled list of four 40px rows: the app applies every reorder, except
// that it refuses to move anything while `window.refuse` is set.
const fixture = `
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
// The model's moveItem, inline: the fixture resolves from the repository root.
const moveItem = (list, from, to) => { const next = list.slice(); next.splice(to, 0, ...next.splice(from, 1)); return next }
import { SortableHandle, SortableList } from './packages/patterns/src/sortable-list.tsx'

function App() {
  const [items, setItems] = useState(['A', 'B', 'C', 'D'])
  window.order = items
  return React.createElement(SortableList, {
    items,
    keyExtractor: (item) => item,
    itemLabel: (item) => 'Row ' + item,
    accessibilityLabel: 'Rows',
    isDisabled: (item) => item === 'C' && window.pinC === true,
    itemStyle: { height: 40, display: 'flex', alignItems: 'center' },
    onReorder: (reorder) => {
      window.reorders.push(reorder)
      if (!window.refuse) setItems((current) => moveItem(current, reorder.from, reorder.to))
    },
    renderItem: ({ item, dragging }) =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement(SortableHandle, { accessibilityLabel: 'Reorder ' + item }, '::'),
        React.createElement('span', { 'data-dragging': String(dragging) }, item),
      ),
  })
}

window.mount = () => {
  window.reorders = []
  window.fixtureRoot?.unmount()
  window.fixtureRoot = createRoot(document.querySelector('#root'))
  window.fixtureRoot.render(React.createElement(App, { key: Math.random() }))
}
window.mount()
`

/** What the live announcer has said, once its delayed text has landed. */
async function announcements(page) {
  await page.waitForTimeout(80)
  return page.evaluate(() =>
    [...(document.getElementById('__hozo_live_announcer')?.children ?? [])].map(
      (node) => node.textContent,
    ),
  )
}

test('keyboard, pointer, cancel, refusal and reduced motion in a real browser', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    stdin: { contents: fixture, resolveDir: root, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    alias: {
      react: path.dirname(require.resolve('react/package.json')),
      'react-dom': path.dirname(require.resolve('react-dom/package.json')),
    },
  })
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setContent('<!doctype html><div id="root"></div><button id="after">After</button>')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const handle = (item) => page.getByRole('button', { name: `Reorder ${item}` })
    const order = () => page.evaluate(() => window.order.join(''))
    try {
      await handle('A').waitFor()
    } catch (error) {
      throw new Error(`${error.message}\nBrowser errors: ${errors.join('\n')}`)
    }

    // The handle says what it is and how to use it.
    assert.equal(await handle('A').getAttribute('aria-roledescription'), 'sortable')
    assert.match(
      await handle('A').evaluate((node) => node.ariaDescription ?? ''),
      /^$|Space or Enter/,
    )
    const described = await handle('A').evaluate(
      (node) => document.getElementById(node.getAttribute('aria-describedby'))?.textContent,
    )
    assert.match(described, /Press Space or Enter to pick up/)

    // Keyboard: lift, move twice, drop. Focus stays on the moved row's handle.
    await handle('A').focus()
    await page.keyboard.press('Space')
    assert.equal(await handle('A').getAttribute('aria-pressed'), 'true')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    assert.equal(await order(), 'ABCD', 'nothing is reported before the drop')
    await page.keyboard.press('Enter')
    assert.equal(await order(), 'BCAD')
    assert.equal(
      await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
      'Reorder A',
    )
    assert.equal(await handle('A').getAttribute('aria-pressed'), 'false')
    const said = await announcements(page)
    assert.ok(said.includes('Row A picked up, position 1 of 4'), said.join(' | '))
    assert.ok(said.includes('Row A moved to position 3 of 4'), said.join(' | '))
    assert.ok(said.includes('Row A dropped at position 3 of 4'), said.join(' | '))

    // Escape puts the row back and reports nothing.
    const before = await page.evaluate(() => window.reorders.length)
    await handle('B').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    assert.equal(await order(), 'BCAD')
    assert.equal(await page.evaluate(() => window.reorders.length), before)

    // Alt+arrow moves one place without lifting.
    await handle('D').focus()
    // Read the moved row's drawn position in the same task as the key, so the
    // slide from its old place has not finished yet.
    const sliding = await page.evaluate(async () => {
      const row = () =>
        [...document.querySelectorAll('li')].find((node) => node.textContent.endsWith('D'))
      const laidOut = row().offsetTop
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true }),
      )
      await new Promise((resolve) => requestAnimationFrame(resolve))
      return {
        was: laidOut,
        now: row().offsetTop,
        drawn: row().getBoundingClientRect().top - row().parentElement.getBoundingClientRect().top,
      }
    })
    assert.equal(sliding.now, sliding.was - 40, 'the row is laid out one place up')
    assert.ok(sliding.drawn > sliding.now, `the row slides from below: ${JSON.stringify(sliding)}`)
    assert.equal(await order(), 'BCDA')
    assert.equal(
      await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
      'Reorder D',
    )
    // Unlifted plain arrows are left to the page.
    await page.keyboard.press('ArrowUp')
    assert.equal(await order(), 'BCDA')

    // Pointer: drag B (first row) down past two row centres.
    await page.evaluate(() => window.mount())
    const box = await handle('A').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 45, { steps: 4 })
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 85, { steps: 4 })
    await page.waitForTimeout(50)
    // While dragging, the rows passed have slid up to make room.
    const slid = await page.evaluate(() =>
      [...document.querySelectorAll('li')].map((node) => node.style.transform),
    )
    assert.match(slid[1], /translateY\(-40px\)/)
    assert.match(slid[2], /translateY\(-40px\)/)
    assert.equal(slid[3], '')
    await page.mouse.up()
    assert.equal(await order(), 'BCAD')
    // The dragged handle keeps focus, without the keyboard focus ring.
    assert.deepEqual(
      await page.evaluate(() => [
        document.activeElement?.getAttribute('aria-label'),
        document.activeElement?.matches(':focus-visible'),
      ]),
      ['Reorder A', false],
    )

    // A refused drop leaves the order alone, and the row slides home.
    await page.evaluate(() => {
      window.refuse = true
    })
    const first = await handle('B').boundingBox()
    await page.mouse.move(first.x + 4, first.y + 4)
    await page.mouse.down()
    await page.mouse.move(first.x + 4, first.y + 4 + 90, { steps: 5 })
    await page.mouse.up()
    assert.equal(await order(), 'BCAD')
    assert.deepEqual(await page.evaluate(() => window.reorders.at(-1)), {
      key: 'B',
      from: 0,
      to: 2,
    })
    await page.evaluate(() => {
      window.refuse = false
    })

    // A disabled row's handle cannot be picked up.
    await page.evaluate(() => {
      window.pinC = true
      window.mount()
    })
    assert.equal(await handle('C').isDisabled(), true)
    assert.equal(await handle('A').isDisabled(), false)

    // With reduced motion, rows do not slide.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => {
      window.pinC = false
      window.mount()
    })
    await handle('A').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    assert.deepEqual(
      await page.evaluate(() =>
        [...document.querySelectorAll('li')].map((node) => node.style.transition),
      ),
      ['none', 'none', 'none', 'none'],
    )
    await page.keyboard.press('Escape')

    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
