// What `AudioWaveform`, `DataGrid`, `CodeDiff`, `TraceWaterfall`, `ResourceScheduler` and
// `ImageAnnotator` do after a press or a new prop. Focus and where things are drawn are the
// browser's to answer.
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
      import {AudioWaveform} from './packages/ui/src/audio-waveform.tsx';
      import {CodeDiff} from './packages/ui/src/code-diff.tsx';
      import {TraceWaterfall} from './packages/ui/src/trace-waterfall.tsx';
      import {ResourceScheduler} from './packages/ui/src/resource-scheduler.tsx';
      import {ImageAnnotator} from './packages/ui/src/image-annotator.tsx';
      import {DataGrid} from './packages/ui/src/data-grid.tsx';
      const all = {AudioWaveform, DataGrid, CodeDiff, TraceWaterfall, ResourceScheduler, ImageAnnotator};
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

const grid = {
  title: 'Parts',
  columns: [
    { key: 'id', header: 'ID', editable: false },
    { key: 'count', header: 'Count', type: 'number' },
    { key: 'kind', header: 'Kind', type: 'select', options: ['a', 'b'] },
  ],
  defaultRows: [
    { id: 'x', count: 1, kind: 'a' },
    { id: 'y', count: 2, kind: 'b' },
  ],
}
const focused = (page) =>
  page.evaluate(() => {
    const at = document.activeElement
    return at.getAttribute('aria-label') ?? at.textContent
  })

test('a DataGrid cell is edited from the keyboard, and focus comes back to it', {
  skip,
}, async () => {
  await open('DataGrid', grid, async (page) => {
    await button(page, 'Row 1 Count: 1').focus()
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'Edit row 1 Count')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('no')
    await page.keyboard.press('Enter')
    assert.match(await page.getByRole('status').innerText(), /must be a finite number/)
    assert.equal(await focused(page), 'Edit row 1 Count')
    await page.keyboard.press('Escape')
    assert.equal(await focused(page), 'Row 1 Count: 1')
    assert.equal(await page.getByRole('status').innerText(), '')

    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'Row 1 Count: 1')
    assert.equal(await button(page, 'Undo').isDisabled(), true, 'nothing changed')

    await page.keyboard.press('Enter')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('7')
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'Row 1 Count: 7')

    await button(page, 'Row 1 Kind: a').focus()
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'a')
    await button(page, 'b').press('Enter')
    assert.equal(await focused(page), 'Row 1 Kind: b')
  })
})

test('a DataGrid paste says what it refused, and stays open to put it right', {
  skip,
}, async () => {
  await open('DataGrid', grid, async (page) => {
    await button(page, 'Right').click()
    await button(page, 'Paste TSV').click()
    assert.equal(await focused(page), 'TSV paste input')
    await page.keyboard.insertText('5\nbad')
    await button(page, 'Apply paste').click()
    const said = await page.getByRole('status').innerText()
    assert.match(said, /1 cell was not pasted\. Row 2, Count: Count must be a finite number\./)
    assert.match(said, /Pasted 1 cell starting at row 1, col 2\./)
    await page.getByLabel('TSV paste input').fill('5\n6')
    await button(page, 'Apply paste').click()
    await page.getByLabel('TSV paste input').waitFor({ state: 'detached' })
    assert.equal(await focused(page), 'Paste TSV')
    await button(page, 'Row 2 Count: 6').waitFor()
  })
})

test('a DataGrid is a grid whose cells have headers, and moves its cell when read-only', {
  skip,
}, async () => {
  await open('DataGrid', { ...grid, readOnly: true }, async (page) => {
    const names = (role) => page.getByRole(role).allInnerTexts()
    assert.deepEqual(
      (await names('columnheader')).map((name) => name.split('\n')[0]),
      ['#', 'ID', 'Count', 'Kind'],
    )
    assert.deepEqual(await names('gridcell'), ['x', '1', 'a', 'y', '2', 'b'])
    await button(page, 'Down').click()
    assert.equal(await page.getByRole('status').innerText(), 'Row 2, ID.')
  })
})

test('a DataGrid whose rows are taken away has no active cell among them', { skip }, async () => {
  const { defaultRows, ...rest } = grid
  await open('DataGrid', { ...rest, rows: defaultRows }, async (page, draw) => {
    await button(page, 'Down').click()
    await page.getByText('Cell 2:1', { exact: true }).waitFor()
    await draw({ ...rest, rows: defaultRows.slice(0, 1) })
    await page.getByText('Cell 1:1', { exact: true }).waitFor()
  })
})

// The classes a drag needs, since the page has no stylesheet of them.
const canvasCss = `.absolute{position:absolute}.inset-0{inset:0}.h-full{height:100%}
  .w-full{width:100%}.relative{position:relative;width:400px}.size-8{width:32px;height:32px}
  .right-0{right:0}.bottom-0{bottom:0}[data-hozo-pointer-events=box-none]{pointer-events:none}[data-hozo-pointer-events=box-none]>*{pointer-events:auto}.-ml-4{margin-left:-16px}.-mt-4{margin-top:-16px}
  .web\\:touch-none{touch-action:none}`

/** Drags from the middle of an element, or from a point of it. */
async function drag(page, target, dx, dy) {
  const box = await target.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx / 2, y + dy / 2)
  await page.mouse.move(x + dx, y + dy)
}

test('a selected annotation is dragged, and its region resized by the corner', {
  skip,
}, async () => {
  const props = {
    src: 'data:,',
    alt: 'Plan',
    defaultSelectedId: 'r',
    defaultAnnotations: [
      { id: 'r', kind: 'rect', label: 'Region', x: 0.2, y: 0.2, width: 0.4, height: 0.4 },
      { id: 'p', kind: 'pin', label: 'Pin', x: 0.4, y: 0.4 },
    ],
  }
  await open('ImageAnnotator', props, async (page) => {
    await page.addStyleTag({ content: canvasCss })
    const said = () => page.getByRole('status').allInnerTexts()
    const grip = page.locator('.cursor-move')
    const marker = page.getByRole('button', { name: /^Region/ })

    // 400 by 225 pixels: 40 across is 10%, and 45 down is 20%.
    await drag(page, page.locator('.cursor-nwse-resize'), 40, 45)
    assert.match(await marker.first().getAttribute('style'), /width: ?50%; ?height: ?60%/)
    assert.deepEqual(await said(), [], 'nothing is said, or handed on, before it is let go')
    await page.mouse.up()
    assert.deepEqual(await said(), ['Resized Region. Region from 20%, 20% to 70%, 80%.'])

    // Past the edge it stops there, and keeps its size. The pin on it stays in reach.
    const box = await grip.boundingBox()
    await page.mouse.move(box.x + 10, box.y + 60)
    await page.mouse.down()
    await page.mouse.move(box.x + 900, box.y + 60, { steps: 3 })
    await page.mouse.up()
    assert.deepEqual(await said(), ['Moved Region. Region from 50%, 20% to 100%, 80%.'])

    // A press that does not move is still a press.
    await grip.click({ position: { x: 8, y: 60 } })
    assert.equal(await grip.count(), 0)
    await page.getByRole('button', { name: /^Pin/ }).first().click()
    await drag(page, grip, -40, 0)
    await page.mouse.up()
    assert.deepEqual(await said(), ['Moved Pin. Pin at 30% across, 40% down.'])
  })
})

test('a finger drags the selected annotation, and scrolls the page from the image', {
  skip,
}, async () => {
  const props = {
    src: 'data:,',
    alt: 'Plan',
    defaultSelectedId: 'p',
    defaultAnnotations: [{ id: 'p', kind: 'pin', label: 'Pin', x: 0.5, y: 0.5 }],
  }
  await open('ImageAnnotator', props, async (page) => {
    await page.addStyleTag({ content: `${canvasCss} body{height:3000px}` })
    const touch = await page.context().newCDPSession(page)
    const swipe = async (x, y, by) => {
      const send = (type, touchPoints) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints })
      await send('touchStart', [{ x, y }])
      for (let step = 1; step <= 10; step++) {
        await send('touchMove', [{ x, y: y + (by * step) / 10 }])
      }
      await send('touchEnd', [])
    }
    const box = await page.locator('.cursor-move').boundingBox()
    await swipe(box.x + 16, box.y + 16, -45)
    assert.equal(await page.evaluate(() => scrollY), 0)
    const moved = ['Moved Pin. Pin at 50% across, 30% down.']
    assert.deepEqual(await page.getByRole('status').allInnerTexts(), moved)
    await swipe(box.x + 100, box.y + 60, -90)
    await page.waitForFunction(() => scrollY > 0)
    assert.deepEqual(
      await page.getByRole('status').allInnerTexts(),
      moved,
      'a scroll places nothing',
    )
  })
})

test('a selected ImageAnnotator annotation goes where the image is pressed, scrolled or not', {
  skip,
}, async () => {
  const props = { src: 'data:,', alt: 'Plan' }
  await open('ImageAnnotator', props, async (page) => {
    // The classes, since this page has no stylesheet of them.
    await page.addStyleTag({
      content:
        '.absolute{position:absolute}.inset-0{inset:0}.h-full{height:100%}.w-full{width:100%}.relative{position:relative;width:400px;margin-top:900px}',
    })
    const layer = page.locator('.cursor-crosshair')
    assert.equal(await layer.count(), 0, 'nothing is selected')
    await button(page, 'Add pin').click()
    await layer.click({ position: { x: 100, y: 180 } })
    assert.ok(await page.evaluate(() => scrollY > 0))
    assert.equal(
      await page.getByRole('status').innerText(),
      'Moved Pin 1. Pin at 25% across, 80% down.',
    )
    await button(page, 'Add region').click()
    await layer.click({ position: { x: 200, y: 100 } })
    assert.match(
      await page.getByRole('status').innerText(),
      /^Moved Region 2\. Region from 38%, 33%/,
    )
    await button(page, 'Wider').click()
    assert.equal(
      await page.getByRole('status').innerText(),
      'Resized Region 2. Region from 38%, 33% to 67%, 55%.',
    )
    // Not a stop for a keyboard or a screen reader.
    assert.equal(await layer.getAttribute('tabindex'), null)
    assert.equal(await layer.getAttribute('role'), null)
  })
})

test('a DataGrid is one Tab stop, and arrow keys move between its cells', { skip }, async () => {
  await open('DataGrid', grid, async (page) => {
    const stops = page.locator(
      '[role=grid] [tabindex="0"], [role=grid] button:not([tabindex="-1"])',
    )
    await page.getByRole('grid').waitFor()
    assert.equal(await stops.count(), 1)
    await button(page, 'Right').focus()
    await page.keyboard.press('Tab')
    // Nothing to press in it, so the cell takes the focus itself.
    assert.equal(await focused(page), 'x')
    await page.keyboard.press('ArrowRight')
    assert.equal(await focused(page), 'Row 1 Count: 1')
    await page.keyboard.press('ArrowDown')
    assert.equal(await focused(page), 'Row 2 Count: 2')
    await page.keyboard.press('Control+End')
    assert.equal(await focused(page), 'Row 2 Kind: b')
    await page.keyboard.press('Home')
    assert.equal(await focused(page), 'y')
    assert.equal(await stops.count(), 1)

    // In an editor the arrows are the text's.
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowLeft')
    assert.equal(await focused(page), 'Edit row 2 Count')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'b')
    await page.keyboard.press('Escape')
    assert.equal(await focused(page), 'Row 2 Kind: b')

    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    await page.keyboard.press('ArrowRight')
    assert.equal(await focused(page), 'Row 2 Count: 2')
  })
})

test('arrow keys reach a checkbox of a DataGrid, and one that is read-only', { skip }, async () => {
  const props = {
    columns: [
      { key: 'id', header: 'ID' },
      { key: 'on', header: 'On', type: 'boolean' },
    ],
    defaultRows: [{ id: 'x', on: false }],
  }
  await open('DataGrid', props, async (page, draw) => {
    await button(page, 'Row 1 ID: x').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await focused(page), 'Row 1 On')
    await page.keyboard.press('Space')
    assert.equal(await page.getByRole('checkbox').isChecked(), true)
    await draw({ ...props, readOnly: true })
    const cell = page.locator('[role=gridcell][tabindex="0"]')
    assert.equal(await cell.getByRole('checkbox').isDisabled(), true)
    await cell.focus()
    await page.keyboard.press('ArrowLeft')
    assert.equal(await focused(page), 'x')
  })
})

test('an optional DataGrid cell is emptied from its editor', { skip }, async () => {
  const columns = grid.columns.map((column) => ({ ...column, optional: true }))
  await open('DataGrid', { ...grid, columns }, async (page) => {
    await button(page, 'Row 1 Count: 1').click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'Row 1 Count: empty')
    await button(page, 'Row 1 Kind: a').click()
    await button(page, 'None').click()
    assert.equal(await focused(page), 'Row 1 Kind: empty')
  })
})

const waveform = {
  title: 'Take 1',
  peaks: [0.2, 0.5, 0.8, 0.6, 0.9, 0.4, 0.3, 0.7],
  durationMs: 40_000,
  defaultMarkers: [{ id: 'intro', timeMs: 4_500, label: 'Intro', tone: 'accent' }],
}

test('AudioWaveform seeks by steps and segments, sets and clears a range, and announces changes', {
  skip,
}, async () => {
  await open('AudioWaveform', waveform, async (page) => {
    // The classes the seek overlay needs, since the page has no stylesheet of them.
    await page.addStyleTag({
      content:
        '.relative{position:relative;width:400px}.h-24{height:96px}.absolute{position:absolute}.inset-0{inset:0}.flex{display:flex}.flex-row{flex-direction:row}.flex-1{flex:1}.h-full{height:100%}',
    })
    await button(page, 'Seek forward 5 seconds').click()
    assert.equal(await page.getByRole('status').innerText(), 'Playhead at 0:05.0')
    await page.getByText('0:05.0 / 0:40.0', { exact: true }).waitFor()

    await button(page, 'Seek back 1 second').click()
    assert.equal(await page.getByRole('status').innerText(), 'Playhead at 0:04.0')

    await button(page, 'Set start').click()
    assert.equal(await page.getByRole('status').innerText(), 'Range set to 0:04.0–0:09.0')
    await page.getByText('range 0:04.0–0:09.0', { exact: true }).waitFor()

    await button(page, 'Seek to 0:22.0 (segment 0:20.0 to 0:24.0)').click()
    assert.equal(await page.getByRole('status').innerText(), 'Playhead at 0:22.0')
    await button(page, 'Set end').click()
    assert.equal(await page.getByRole('status').innerText(), 'Range set to 0:04.0–0:22.0')

    await button(page, 'Clear range').click()
    assert.equal(await page.getByRole('status').innerText(), 'Cleared time range')
    await page.getByText('range 0:04.0–0:22.0', { exact: true }).waitFor({ state: 'detached' })
  })
})

test('AudioWaveform adds markers without reusing numbers, selects to seek, and removes them', {
  skip,
}, async () => {
  await open('AudioWaveform', waveform, async (page) => {
    await button(page, 'Seek forward 5 seconds').click()
    await button(page, 'Add marker').click()
    assert.equal(await page.getByRole('status').innerText(), 'Added Marker 1 at 0:05.0')
    await page.getByText('2 markers', { exact: true }).waitFor()

    const introBtn = button(page, 'Intro at 0:04.5 (cue)')
    await introBtn.click()
    assert.equal(await introBtn.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.getByRole('status').innerText(), 'Selected Intro at 0:04.5')
    await page.getByText('0:04.5 / 0:40.0', { exact: true }).waitFor()

    await button(page, 'Remove Marker 1').click()
    assert.equal(await page.getByRole('status').innerText(), 'Removed Marker 1')
    await page.getByText('1 marker', { exact: true }).waitFor()

    await button(page, 'Add marker').click()
    assert.equal(await page.getByRole('status').innerText(), 'Added Marker 2 at 0:04.5')
  })
})
