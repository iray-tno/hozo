// A2UI's Basic Catalog, from the same messages on the Web (the built app in
// Chromium) and on Native (Hozo's compiler, with the platform as strings).
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { chromium } from 'playwright-core'
import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { SURFACE_ID } from '../src/fixtures.ts'
import { buildNativeCatalogHarness, flat } from './native-harness.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const V1 = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'
const V0_9 = 'https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json'
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))

if (process.env.CI) assert.ok(executablePath, 'CI must draw the Basic Catalog in a browser')

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
let harness
let server
let browser

before(async () => {
  harness = await buildNativeCatalogHarness()
  if (!executablePath) return
  server = createServer((req, res) => {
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
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] })
})

after(async () => {
  await browser?.close()
  if (server) await new Promise((resolve) => server.close(resolve))
})

/** The messages that put `components` on screen, as one protocol version writes them. */
function surface(components, { version = '1.0', dataModel = {} } = {}) {
  const list = Object.entries(components).map(([id, [component, props]]) => ({
    id,
    component,
    ...props,
  }))
  if (version === '1.0')
    return [
      {
        version,
        createSurface: { surfaceId: SURFACE_ID, catalogId: V1, components: list, dataModel },
      },
    ]
  return [
    { version, createSurface: { surfaceId: SURFACE_ID, catalogId: V0_9 } },
    { version, updateDataModel: { surfaceId: SURFACE_ID, path: '/', value: dataModel } },
    { version, updateComponents: { surfaceId: SURFACE_ID, components: list } },
  ]
}

async function onWeb(messages, check, width = 360) {
  if (!browser) return
  const page = await browser.newPage({ viewport: { width, height: 700 } })
  const problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/`)
    await page.waitForFunction(() => Boolean(window.__a2uiSpike))
    assert.deepEqual(await page.evaluate((m) => window.__a2uiSpike.load(m), messages), [])
    await check(page)
    assert.deepEqual(problems, [])
  } finally {
    await page.close()
  }
}

async function onNative(messages, check) {
  const actions = []
  const errors = []
  const store = createA2uiStore({
    catalogs: harness.a2uiBasicCatalogs,
    onAction: (action) => actions.push(action),
    onError: (error) => errors.push(error),
  })
  assert.deepEqual(store.processMessages(messages), [])
  let tree
  await act(async () => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  try {
    await check({ root: tree.root, store, actions, errors })
  } finally {
    await act(async () => tree.unmount())
  }
}

const textIn = (node) =>
  typeof node === 'string' ? node : (node.children ?? []).map(textIn).join('')
const nativeText = (root, text) =>
  root.findAllByType('NativeText').find((node) => textIn(node) === text)
/** The nearest host above `node` whose style has `key`. */
function above(node, key) {
  for (let at = node.parent; at; at = at.parent) {
    if (typeof at.type !== 'string') continue
    const style = flat(at.props.style)
    if (key in style) return style
  }
  return undefined
}
const box = (page, text) => page.getByText(text, { exact: true }).boundingBox()

test('weights share out a row, and a long sentence in one wraps', async () => {
  const long = 'A sentence that is much too long to fit on one line. '.repeat(3).trim()
  const messages = surface({
    root: ['Column', { children: ['shares', 'sentence'] }],
    shares: ['Row', { children: ['one', 'three'] }],
    one: ['Card', { child: 'oneText', weight: 1 }],
    oneText: ['Text', { text: 'One' }],
    three: ['Card', { child: 'threeColumn', weight: 3 }],
    threeColumn: ['Column', { children: ['threeText', 'more'] }],
    threeText: ['Text', { text: 'Three' }],
    more: ['Text', { text: 'More' }],
    sentence: ['Row', { children: ['long', 'end'] }],
    long: ['Text', { text: long }],
    end: ['Text', { text: 'End' }],
  })
  await onWeb(
    messages,
    async (page) => {
      const cards = await page.evaluate(() =>
        ['One', 'Three'].map((text) => {
          const leaf = [...document.querySelectorAll('p')].find((p) => p.textContent === text)
          let card = leaf
          while (getComputedStyle(card).borderTopWidth !== '1px') card = card.parentElement
          const { width, height } = card.getBoundingClientRect()
          return { width, height }
        }),
      )
      assert.ok(Math.abs(cards[1].width / cards[0].width - 3) < 0.1, JSON.stringify(cards))
      assert.equal(cards[0].height, cards[1].height)
      const [sentence, end] = [await box(page, long), await box(page, 'End')]
      assert.ok(sentence.height > end.height)
      assert.ok(end.x + end.width <= 600)
    },
    600,
  )
  await onNative(messages, ({ root }) => {
    for (const [text, share] of [
      ['One', 1],
      ['Three', 3],
    ]) {
      const style = above(nativeText(root, text), 'flexBasis')
      assert.equal(style.flexGrow, share)
      assert.equal(style.flexBasis, 0)
    }
    assert.equal(above(nativeText(root, long), 'flexShrink').flexShrink, 1)
  })
})

test('a weight means nothing outside a Row or Column, and keeps its content in a Column', async () => {
  const messages = surface({
    root: ['Column', { children: ['card', 'tall'] }],
    card: ['Card', { child: 'inside' }],
    inside: ['Text', { text: 'Inside', weight: 2 }],
    tall: ['Text', { text: 'Tall', weight: 2 }],
  })
  await onWeb(messages, async (page) => {
    assert.ok((await box(page, 'Tall')).height > 0)
  })
  await onNative(messages, ({ root }) => {
    assert.equal(above(nativeText(root, 'Inside'), 'flexGrow'), undefined)
    const tall = above(nativeText(root, 'Tall'), 'flexGrow')
    assert.equal(tall.flexGrow, 2)
    // React Native draws `flexBasis: 0` in a column without a height as nothing.
    assert.equal(tall.flexBasis, undefined)
  })
})

test('dividers have a length along either axis', async () => {
  const messages = surface({
    root: ['Column', { children: ['sides', 'line', 'choice'] }],
    sides: ['Row', { children: ['left', 'bar', 'right'], align: 'center' }],
    left: ['Text', { text: 'Left' }],
    bar: ['Divider', { axis: 'vertical' }],
    right: ['Text', { text: 'Right' }],
    line: ['Divider', {}],
    choice: ['Row', { children: ['before', 'or'] }],
    before: ['Divider', {}],
    or: ['Text', { text: 'or' }],
  })
  await onWeb(messages, async (page) => {
    const lines = await page.evaluate(() =>
      [...document.querySelectorAll('[role="separator"], hr')].map((node) => {
        const { width, height } = node.getBoundingClientRect()
        return [width, height]
      }),
    )
    assert.equal(lines.length, 3)
    assert.equal(lines[0][0], 1)
    assert.ok(lines[0][1] > 10)
    assert.ok(lines[1][0] > 300)
    assert.ok(lines[2][0] > 200)
  })
  await onNative(messages, ({ root }) => {
    const lines = root
      .findAll((node) => typeof node.type === 'string' && 'style' in node.props)
      .map((node) => flat(node.props.style))
      .filter((style) => style.width === 1 || style.height === 1)
    assert.equal(lines.length, 3)
    assert.equal(lines[0].alignSelf, 'stretch')
    assert.equal(lines[2].flexGrow, 1)
  })
})

test('a list is one to a screen reader, and scrolls across when asked to', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['down', 'across'] }],
      down: ['List', { children: { componentId: 'name', path: '/names' } }],
      across: ['List', { children: ['wide1', 'wide2', 'wide3'], direction: 'horizontal' }],
      name: ['Text', { text: { '@path': 'name' } }],
      ...Object.fromEntries(
        ['wide1', 'wide2', 'wide3'].map((id) => [id, ['Text', { text: `${id} `.repeat(40) }]]),
      ),
    },
    { dataModel: { names: [{ name: 'Ada' }, { name: 'Grace' }] } },
  )
  await onWeb(messages, async (page) => {
    assert.equal(await page.getByRole('list').count(), 2)
    assert.equal(await page.getByRole('listitem').count(), 5)
    const [scrolls, pageWidth] = await page.evaluate(() => {
      const across = [...document.querySelectorAll('ul')].at(-1).closest('[data-hozo-horizontal]')
      return [across.scrollWidth > across.clientWidth, document.documentElement.scrollWidth]
    })
    assert.equal(scrolls, true)
    assert.ok(pageWidth <= 360, 'the page itself does not scroll sideways')
  })
  await onNative(messages, ({ root }) => {
    const views = root.findAllByType('NativeScrollView')
    assert.deepEqual(
      views.map((view) => Boolean(view.props.horizontal)),
      [false, true],
    )
  })
})

test('v0.9.1 heading levels and list markers are drawn', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['title', 'steps'] }],
      title: ['Text', { text: 'Setting up', variant: 'h2' }],
      steps: ['List', { children: ['first', 'second'], listStyle: 'ordered' }],
      first: ['Text', { text: 'Unpack' }],
      second: ['Text', { text: 'Plug in' }],
    },
    { version: 'v0.9.1' },
  )
  await onWeb(messages, async (page) => {
    await page.getByRole('heading', { level: 2, name: 'Setting up' }).waitFor()
    await page.getByText('2.', { exact: true }).waitFor()
  })
  await onNative(messages, ({ root }) => {
    assert.ok(nativeText(root, 'Setting up'))
    assert.ok(nativeText(root, '2.'))
  })
})

test('tabs show the child of the tab that was chosen', async () => {
  const messages = surface({
    root: [
      'Tabs',
      {
        tabs: [
          { title: 'Overview', child: 'a' },
          { title: 'Details', child: 'b' },
        ],
      },
    ],
    a: ['Text', { text: 'First panel' }],
    b: ['Text', { text: 'Second panel' }],
  })
  await onWeb(messages, async (page) => {
    await page.getByText('First panel').waitFor()
    await page.getByRole('tab', { name: 'Details' }).click()
    await page.getByText('Second panel').waitFor()
    assert.equal(await page.getByText('First panel').isVisible(), false)
  })
  await onNative(messages, async ({ root }) => {
    const details = root
      .findAllByType('NativePressable')
      .find((node) => textIn(node).includes('Details'))
    await act(async () => details.props.onPress({}))
    assert.ok(nativeText(root, 'Second panel'))
  })
})
