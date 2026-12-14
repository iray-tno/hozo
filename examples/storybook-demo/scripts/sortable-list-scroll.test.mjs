// A list longer than what it scrolls in: dragging a row near an edge has to
// bring the rest of the list to it (#2726).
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

// Twenty 40px rows, 800px in all, in a box the test styles.
const fixture = `
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SortableHandle, SortableList } from './packages/patterns/src/sortable-list.tsx'
const h = React.createElement

function App({ box, list }) {
  const [items, setItems] = useState(Array.from({ length: 20 }, (_, i) => 'R' + i))
  window.order = items
  return h('div', { id: 'box', style: box }, h(SortableList, {
    items,
    style: list,
    keyExtractor: (item) => item,
    itemLabel: (item) => item,
    itemStyle: { height: 40 },
    onReorder: ({ from, to }) => setItems((current) => {
      const next = current.slice()
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    }),
    renderItem: ({ item }) =>
      h(SortableHandle, { accessibilityLabel: item, style: { height: 40, width: 60 } }, item),
  }))
}

window.mount = (box, list) => {
  window.fixtureRoot?.unmount()
  window.fixtureRoot = createRoot(document.querySelector('#root'))
  window.fixtureRoot.render(h(App, { box, list }))
  window.scrollTo(0, 0)
}
`

const BOX = { height: 200, overflowY: 'auto' }

/** A page with the fixture on it, and what both tests ask of it. */
async function open() {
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
  const page = await browser.newPage({ viewport: { width: 400, height: 500 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setContent(
    '<!doctype html><style>body{margin:0}</style><div id="root"></div><div style="height:2000px"></div>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const handle = (item) => page.getByRole('button', { name: item, exact: true })
  const mount = async (box, list) => {
    await page.evaluate((styles) => window.mount(...styles), [box, list])
    await handle('R0').waitFor()
  }
  const scrolled = () =>
    page.evaluate(() => ({ box: document.querySelector('#box').scrollTop, page: scrollY }))
  const at = (item) => page.evaluate((name) => window.order.indexOf(name), item)
  return { browser, page, errors, handle, mount, scrolled, at }
}

test('a drag near an edge scrolls the list to its end and no further', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount, scrolled, at } = await open()
  try {
    const grab = async (item) => {
      const box = await handle(item).boundingBox()
      await page.mouse.move(30, box.y + 20)
      await page.mouse.down()
    }
    const middle = async (item) => (await handle(item).boundingBox()).y + 20
    /** Wait until nothing has scrolled for a while; a runaway never settles. */
    const settled = async () => {
      let last = await scrolled()
      for (let tries = 0; tries < 60; tries++) {
        await page.waitForTimeout(150)
        const now = await scrolled()
        if (now.box === last.box && now.page === last.page) return now
        last = now
      }
      assert.fail(`still scrolling: ${JSON.stringify(last)}`)
    }

    // Down: held at the box's edge, the first row reaches the last place.
    await mount(BOX)
    await grab('R0')
    await page.mouse.move(30, 195, { steps: 5 })
    assert.deepEqual(await settled(), { box: 600, page: 0 }, 'the box scrolls to the list’s end')
    assert.ok(Math.abs((await middle('R0')) - 195) < 1, 'the row stays under the pointer')
    await page.mouse.up()
    assert.equal(await at('R0'), 19)

    // Up again, with the pointer past the edge rather than inside it.
    await page.waitForTimeout(200)
    await grab('R0')
    await page.mouse.move(30, 100, { steps: 3 })
    await page.mouse.move(30, 2, { steps: 3 })
    assert.deepEqual(await settled(), { box: 0, page: 0 })
    await page.mouse.up()
    assert.equal(await at('R0'), 0)

    // Picking a row up beside an edge scrolls nothing until it is dragged
    // towards that edge.
    await mount(BOX)
    await grab('R4')
    await page.waitForTimeout(200)
    await page.mouse.move(30, 176, { steps: 2 })
    await page.waitForTimeout(200)
    assert.equal((await scrolled()).box, 0)
    await page.mouse.up()

    // The wheel, mid-drag: the row keeps to the pointer, and lands there.
    await mount(BOX)
    await grab('R0')
    await page.mouse.move(30, 110, { steps: 3 })
    await page.mouse.wheel(0, 200)
    assert.equal((await settled()).box, 200)
    assert.ok(Math.abs((await middle('R0')) - 110) < 1)
    await page.mouse.up()
    assert.equal(await at('R0'), 7)

    // No box: the page scrolls, up to the list's end and not the page's.
    await mount({})
    await grab('R0')
    await page.mouse.move(30, 495, { steps: 5 })
    assert.deepEqual(await settled(), { box: 0, page: 300 })
    await page.mouse.up()
    assert.equal(await at('R0'), 19)

    // A list in a fixed panel does not scroll the page behind it, and neither
    // does one on a page a modal has locked.
    await mount({ position: 'fixed', top: 0 })
    await grab('R0')
    await page.mouse.move(30, 495, { steps: 5 })
    await page.waitForTimeout(300)
    assert.equal((await scrolled()).page, 0)
    await page.mouse.up()
    await mount({})
    await page.evaluate(() => {
      document.body.style.overflow = 'hidden'
    })
    await grab('R0')
    await page.mouse.move(30, 495, { steps: 5 })
    await page.waitForTimeout(300)
    assert.equal((await scrolled()).page, 0)
    await page.mouse.up()

    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('a row moved by key stays on screen', { skip: !executablePath }, async () => {
  const { browser, page, errors, handle, mount, at } = await open()
  try {
    /** Where the row is once it has slid, against what shows of its scroller. */
    const shown = async (item, message) => {
      await page.waitForTimeout(250)
      const row = await handle(item).boundingBox()
      const box = await page.evaluate(() => {
        const { top, bottom } = document.querySelector('#box').getBoundingClientRect()
        return { top: Math.max(top, 0), bottom: Math.min(bottom, innerHeight) }
      })
      assert.ok(
        row.y >= box.top - 0.5 && row.y + row.height <= box.bottom + 0.5,
        `${message}: ${JSON.stringify({ row, box })}`,
      )
    }
    const press = async (key, times) => {
      for (let n = 0; n < times; n++) await page.keyboard.press(key)
    }

    // In a box, in one where the list is what its rows are placed by, and
    // where the page is what scrolls.
    for (const [where, box, list] of [
      ['box', BOX],
      ['positioned', { ...BOX, marginTop: 100 }, { position: 'relative', borderTop: '20px solid' }],
      ['page', {}],
    ]) {
      await mount(box, list)
      await handle('R0').focus()
      await page.keyboard.press('Space')
      await press('ArrowDown', 15)
      await shown('R0', `${where}: picked up and moved down`)
      await press('ArrowUp', 13)
      await shown('R0', `${where}: and back up`)
      await press('ArrowDown', 14)
      await page.keyboard.press('Escape')
      await shown('R0', `${where}: cancelled, back where it was`)
      assert.equal(await at('R0'), 0)

      await press('Alt+ArrowDown', 15)
      await shown('R0', `${where}: moved down without picking up`)
      assert.equal(await at('R0'), 15)
      await press('Alt+ArrowUp', 13)
      await shown('R0', `${where}: and back up`)
      assert.equal(await at('R0'), 2)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
