// What `CodeDiff`, `TraceWaterfall`, `ResourceScheduler` and `ImageAnnotator` do
// after a press or a new prop. Focus and where things are drawn are the browser's
// to answer.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { executablePath, launchCallerBrowser } from './caller-composition-harness.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
const skip = !executablePath

let browser
let script
before(async () => {
  if (skip) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {CodeDiff} from './packages/ui/src/code-diff.tsx';
      import {TraceWaterfall} from './packages/ui/src/trace-waterfall.tsx';
      import {ResourceScheduler} from './packages/ui/src/resource-scheduler.tsx';
      import {ImageAnnotator} from './packages/ui/src/image-annotator.tsx';
      const all = {CodeDiff, TraceWaterfall, ResourceScheduler, ImageAnnotator};
      const root = createRoot(document.querySelector('#root'));
      window.draw = (name, props) => root.render(React.createElement(all[name], props));`,
      resolveDir: root,
      loader: 'tsx',
    },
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
  script = bundle.outputFiles[0].text
  browser = await launchCallerBrowser()
})
after(async () => {
  await browser?.close()
})

async function open(name, props, run) {
  const page = await browser.newPage()
  page.setDefaultTimeout(10_000)
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: script })
    const draw = (next) => page.evaluate(([n, p]) => window.draw(n, p), [name, next])
    await draw(props)
    await run(page, draw)
  } finally {
    await page.close()
  }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })

const lines = Array.from({ length: 200 }, (_, at) => `line ${at}`)
const edited = (...at) => lines.map((line, i) => (at.includes(i) ? `${line}!` : line)).join('\n')

for (const collapsible of [true, false]) {
  test(`Next hunk goes to the hunk, ${collapsible ? 'with' : 'without'} a header that collapses`, {
    skip,
  }, async () => {
    const props = {
      oldText: lines.join('\n'),
      newText: edited(5, 190),
      contextLines: 60,
      collapsible,
    }
    await open('CodeDiff', props, async (page) => {
      await button(page, 'Next hunk').click()
      assert.match(await page.evaluate(() => document.activeElement.textContent), /^@@ -131,/)
      assert.ok(await page.evaluate(() => scrollY > 0))
    })
  })
}

test('a hunk collapsed in one patch is open in the next', { skip }, async () => {
  const patch = (text) => ({ patch: `@@ -1 +1 @@ ${text}\n-old ${text}\n+new ${text}` })
  await open('CodeDiff', patch('one'), async (page, draw) => {
    await page.getByRole('button', { name: /^@@/ }).click()
    await page.getByText('new one', { exact: true }).waitFor({ state: 'detached' })
    await draw(patch('two'))
    await page.getByText('new two', { exact: true }).waitFor()
  })
})

const spans = (status) => ({
  spans: [
    { id: 'p', label: 'Parent', startMs: 0, durationMs: 100 },
    { id: 'c', parentId: 'p', label: 'Child', startMs: 50, durationMs: 50, status },
  ],
})
const bookings = (startMin) => ({
  resources: [{ id: 'r', name: 'Room' }],
  bookings: [
    { id: '1', resourceId: 'r', title: 'One', startMin: 540, endMin: 660 },
    { id: '2', resourceId: 'r', title: 'Two', startMin, endMin: 720 },
  ],
})
for (const [name, filter, before, after, row] of [
  ['TraceWaterfall', 'Errors only', spans('error'), spans('ok'), /^Parent,/],
  ['ResourceScheduler', 'Conflicts only', bookings(600), bookings(660), /^Room: One/],
]) {
  test(`${name}: a filter that matches nothing any more hides nothing`, { skip }, async () => {
    await open(name, before, async (page, draw) => {
      await button(page, filter).click()
      // One name for both states: a pressed "Show all" says the opposite of what is on.
      assert.equal(await button(page, filter).getAttribute('aria-pressed'), 'true')
      await draw(after)
      await button(page, filter).waitFor({ state: 'detached' })
      await page.getByRole('button', { name: row }).waitFor()
    })
  })
}

test('ImageAnnotator says what it added, and does not use a number twice', { skip }, async () => {
  const props = {
    src: 'data:,',
    alt: 'Plan',
    defaultAnnotations: [{ id: 'a', kind: 'pin', label: 'Door', x: 0.5, y: 0.5 }],
  }
  await open('ImageAnnotator', props, async (page) => {
    await button(page, 'Add pin').click()
    assert.match(await page.getByRole('status').innerText(), /^Added Pin 2\./)
    await page.getByRole('button', { name: /^Door/ }).first().click()
    await button(page, 'Remove').click()
    assert.match(await page.getByRole('status').innerText(), /^Removed Door\./)
    await button(page, 'Add pin').click()
    assert.match(await page.getByRole('status').innerText(), /^Added Pin 3\./)
  })
})
