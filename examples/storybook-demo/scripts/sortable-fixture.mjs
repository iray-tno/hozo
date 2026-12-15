// A SortableList in a real browser, for the tests that need layout.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
export const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI requires sortable list browser coverage')

// Rows of 40px, twenty unless told otherwise, in a box the test styles. `list`
// is the list's own props; `widths` gives rows a width each.
const fixture = `
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SortableHandle, SortableList } from './packages/patterns/src/sortable-list.tsx'
import { SortableScope } from './packages/patterns/src/sortable-scope.tsx'
import { SortableTarget } from './packages/patterns/src/sortable-target.tsx'
const h = React.createElement

const chip = ({ item }) => h('span', { id: 'chip', style: { display: 'block', width: 20, height: 10, background: 'red' } }, item)

function App({ box, list, count = 20, widths, preview }) {
  const [items, setItems] = useState(Array.from({ length: count }, (_, i) => 'R' + i))
  window.order = items
  window.reorder = setItems
  return h('div', { id: 'box', style: box }, h(SortableList, {
    items,
    keyExtractor: (item) => item,
    itemLabel: (item) => item,
    itemStyle: { height: 40 },
    renderPreview: preview ? chip : undefined,
    ...list,
    onReorder: ({ from, to }) => setItems((current) => {
      const next = current.slice()
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    }),
    renderItem: ({ item }) =>
      h(SortableHandle, { accessibilityLabel: item, style: { height: 40, width: widths?.[Number(item.slice(1))] ?? 60 } }, item),
  }))
}

// Lists of 40px rows side by side, named by the keys of lists. Each is in a
// box of its own, where boxes styles it; props are each list's own.
function Board({ box, lists, boxes = {}, props = {}, refuse, preview, trash }) {
  const [board, setBoard] = useState(lists)
  window.board = board
  window.moves ??= []
  const move = (from, to) => setBoard((current) => {
    const next = { ...current, [from.list]: current[from.list].slice() }
    const [item] = next[from.list].splice(from.index, 1)
    next[to.list] = next[to.list].slice()
    next[to.list].splice(to.index, 0, item)
    return next
  })
  const drop = (detail) => {
    window.moves.push(detail)
    if (refuse) return
    const { list, index } = detail.from
    setBoard((current) => ({ ...current, [list]: current[list].filter((_, at) => at !== index) }))
  }
  return h(SortableScope, {
    onMove: (detail) => {
      window.moves.push(detail)
      if (!refuse) move(detail.from, detail.to)
    },
  }, h('div', { style: box }, Object.keys(lists).map((id) => h('div', { key: id, id: 'box-' + id, style: boxes[id] },
    h(SortableList, {
      id,
      accessibilityLabel: 'List ' + id,
      items: board[id],
      keyExtractor: (item) => item,
      itemLabel: (item) => item,
      itemStyle: { height: 40 },
      renderPreview: preview ? chip : undefined,
      onReorder: ({ from, to }) => move({ list: id, index: from }, { list: id, index: to }),
      renderItem: ({ item }) =>
        h(SortableHandle, { accessibilityLabel: item, style: { height: 40, width: 60 } }, item),
      ...props[id],
    }))), trash && h(SortableTarget, {
      id: 'trash',
      accessibilityLabel: 'Trash',
      onDrop: drop,
      style: { width: 60, height: 60 },
      ...trash,
    }, ({ over }) => (over ? 'release' : 'trash'))))
}

window.mount = (props) => {
  window.fixtureRoot?.unmount()
  window.fixtureRoot = createRoot(document.querySelector('#root'))
  window.moves = []
  window.fixtureRoot.render(h(props.lists ? Board : App, props))
  window.scrollTo(0, 0)
}
`

/** A page with the fixture on it, and what the tests ask of it. */
export async function open() {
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
  const mount = async (box, props) => {
    await page.evaluate((all) => window.mount(all), { box, ...props })
    await handle(props?.lists ? Object.values(props.lists).flat()[0] : 'R0').waitFor()
  }
  const scrolled = () =>
    page.evaluate(() => ({ box: document.querySelector('#box').scrollTop, page: scrollY }))
  const at = (item) => page.evaluate((name) => window.order.indexOf(name), item)
  return { browser, page, errors, handle, mount, scrolled, at }
}
