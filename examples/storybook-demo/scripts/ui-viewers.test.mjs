// What `DataGrid`, `CodeDiff`, `TraceWaterfall`, `ResourceScheduler`, `ImageAnnotator` and
// `AudioWaveform` do
// after a press or a new prop. Focus and where things are drawn are the browser's
// to answer.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { openCandidateCache } from '@hozo/compiler'
import { loadTheme } from '@hozo/tailwind'
import { build } from 'esbuild'
import {
  createTempDirectory,
  executablePath,
  launchCallerBrowser,
  removeTempDirectory,
} from './caller-composition-harness.mjs'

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
      import {GanttChart} from './packages/ui/src/gantt-chart.tsx';
      import {ImageAnnotator} from './packages/ui/src/image-annotator.tsx';
      import {AudioWaveform} from './packages/ui/src/audio-waveform.tsx';
      import {DataGrid} from './packages/ui/src/data-grid.tsx';
      import {NumberInput} from './packages/ui/src/number-input.tsx';
      // Props go to the page as JSON, so what a change does to them is here.
      const EditableGantt = (props) => {
        const [tasks, setTasks] = React.useState(props.tasks);
        return React.createElement(GanttChart, {...props, tasks,
          onTasksChange: (changes) => { (window.changes ??= []).push(changes);
            setTasks((all) => all.map((task) => ({...task, ...changes.find(({id}) => id === task.id)}))) },
          onCreateTask: (task) => setTasks((all) => [...all, {...task, id: 'new' + all.length, title: 'New'}])});
      };
      const all = {EditableGantt, DataGrid, CodeDiff, TraceWaterfall, ResourceScheduler, GanttChart, ImageAnnotator, AudioWaveform, NumberInput};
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
    assert.deepEqual(await said(), [''], 'nothing is said, or handed on, before it is let go')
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

/** A waveform 400 pixels wide over 40 seconds, so that a pixel is 0.1 s. */
const waveCss = `${canvasCss} .h-24{height:96px}.w-6{width:24px}.inset-y-0{top:0;bottom:0}
  .-ms-3{margin-inline-start:-12px}.relative{height:96px}
  .web\\:touch-pan-y{touch-action:pan-y}`
async function openWave(direction, run) {
  await open('AudioWaveform', { peaks: [1], durationMs: 40_000 }, async (page) => {
    await page.addStyleTag({ content: waveCss })
    await page.evaluate((dir) => {
      document.documentElement.dir = dir
      window.seeks = []
      const onSeek = (at) => window.seeks.push(at)
      window.draw('AudioWaveform', {
        peaks: [1, 0.5],
        durationMs: 40_000,
        defaultCurrentTimeMs: 10_000,
        onSeek,
        key: dir,
      })
    }, direction)
    const slider = page.getByRole('slider', { name: 'Playback position' })
    await page.waitForFunction(() => document.querySelector('[aria-valuenow="10000"]'))
    await run(page, slider, () => page.evaluate(() => window.seeks))
  })
}

for (const [direction, sign] of [
  ['ltr', 1],
  ['rtl', -1],
]) {
  test(`AudioWaveform is one slider for a pointer and the keys, ${direction}`, {
    skip,
  }, async () => {
    await openWave(direction, async (page, slider, seeks) => {
      await drag(page, slider, 45 * sign, 0)
      await page.waitForFunction(() => document.querySelector('[aria-valuenow="14500"]'))
      assert.equal(await slider.getAttribute('aria-valuetext'), '0:14.5 of 0:40.0')
      assert.deepEqual(await seeks(), [], 'a player is not asked to seek during the drag')
      await page.mouse.up()
      assert.deepEqual(await seeks(), [14_500])

      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('PageUp')
      await page.keyboard.press('End')
      await page.keyboard.press('End')
      const arrow = 14_500 + 1000 * sign
      assert.deepEqual(await seeks(), [14_500, arrow, arrow + 5000, 40_000])
      assert.equal(await page.getByRole('slider').count(), 1)
      assert.equal(await page.getByRole('status').innerText(), '', 'the slider itself is read out')
    })
  })
}

test('AudioWaveform leaves an upward swipe to the page', { skip }, async () => {
  await openWave('ltr', async (page, slider, seeks) => {
    await page.addStyleTag({ content: 'body{height:3000px}' })
    const touch = await page.context().newCDPSession(page)
    const send = (type, touchPoints) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints })
    const box = await slider.boundingBox()
    const [x, y] = [box.x + 150, box.y + 80]
    await send('touchStart', [{ x, y }])
    for (let step = 1; step <= 10; step++) await send('touchMove', [{ x, y: y - step * 9 }])
    await send('touchEnd', [])
    await page.waitForFunction(() => scrollY > 0)
    assert.deepEqual(await seeks(), [])
    assert.equal(await slider.getAttribute('aria-valuenow'), '10000', 'and it goes back')

    const top = (await slider.boundingBox()).y + 20
    await send('touchStart', [{ x, y: top }])
    for (let step = 1; step <= 10; step++) await send('touchMove', [{ x: x + step * 5, y: top }])
    await send('touchEnd', [])
    assert.equal((await seeks()).length, 1)
  })
})

test('AudioWaveform restores focus when clearing a range or removing markers', {
  skip,
}, async () => {
  await open(
    'AudioWaveform',
    {
      title: 'Take 1',
      peaks: [0.2, 0.5, 0.8, 0.6],
      durationMs: 40_000,
      defaultCurrentTimeMs: 5_000,
      defaultMarkers: [
        { id: 'intro', timeMs: 4_500, label: 'Intro', tone: 'accent' },
        { id: 'outro', timeMs: 20_000, label: 'Outro', tone: 'neutral' },
      ],
    },
    async (page) => {
      // Setting and clearing a range moves focus back to Set start when Clear range unmounts,
      // and exposes the announcement via a status live region.
      await button(page, 'Set start').click()
      await page.getByText('range 0:05.0–0:10.0', { exact: true }).waitFor()
      assert.equal(await page.getByRole('status').innerText(), 'Range set to 0:05.0–0:10.0')
      await button(page, 'Clear range').click()
      await page.getByText('range 0:05.0–0:10.0', { exact: true }).waitFor({ state: 'detached' })
      assert.equal(await page.getByRole('status').innerText(), 'Range cleared')
      assert.equal(await focused(page), 'Set start')

      // Adding a marker selects it; removing the middle marker moves focus to its next neighbour.
      await button(page, 'Add marker').click()
      await page.getByText('3 markers', { exact: true }).waitFor()
      await button(page, 'Remove Marker 1').click()
      assert.equal(await focused(page), 'Outro at 0:20.0 (note)')

      // Removing the last remaining marker moves focus to its previous neighbour, then Add marker.
      await button(page, 'Remove Outro').click()
      assert.equal(await focused(page), 'Intro at 0:04.5 (cue)')
      await button(page, 'Remove Intro').click()
      assert.equal(await focused(page), 'Add marker')
    },
  )
})

test('ImageAnnotator restores focus to a neighbour or Add pin when removing an annotation', {
  skip,
}, async () => {
  await open(
    'ImageAnnotator',
    {
      src: 'data:,',
      alt: 'Plan',
      defaultAnnotations: [
        { id: 'a', kind: 'pin', label: 'Door', x: 0.2, y: 0.3 },
        { id: 'b', kind: 'pin', label: 'Window', x: 0.6, y: 0.4 },
      ],
      defaultSelectedId: 'a',
    },
    async (page) => {
      await button(page, 'Remove').click()
      assert.match(await focused(page), /1\. Window/)
      await page.keyboard.press('Enter')
      await button(page, 'Remove').click()
      assert.equal(await focused(page), 'Add pin')
    },
  )
})

// A reader watches a live region for changes. One that comes onto the page with its
// first message already in it is a new element to it, and may not be read.
for (const [name, props, press, words] of [
  ['CodeDiff', { patch: '@@ -1 +1 @@\n-old\n+new' }, 'Split', /^Switched to split/],
  ['ImageAnnotator', { src: 'data:,', alt: 'Plan' }, 'Add pin', /^Added Pin 1/],
  ['AudioWaveform', { peaks: [1], durationMs: 9000 }, 'Add marker', /^Added Marker 1/],
]) {
  test(`${name} says its first message in a region that was already there`, { skip }, async () => {
    await open(name, props, async (page) => {
      const region = await page.getByRole('status').elementHandle()
      assert.equal(await region.innerText(), '')
      await button(page, press).click()
      await page.getByRole('status').getByText(words).waitFor()
      assert.match(await region.innerText(), words)
    })
  })
}

// The classes of `@hozo/ui`, for a test of where things are drawn.
async function styles() {
  const ui = path.join(root, 'packages/ui')
  const directory = createTempDirectory('hozo-ui-viewers-')
  try {
    const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', ui)
    const cache = openCandidateCache(path.join(directory, 'candidates.json'))
    for (const file of readdirSync(path.join(ui, 'src')))
      if (file.endsWith('.tsx'))
        cache.scanFile(file, readFileSync(path.join(ui, 'src', file), 'utf8'), 1)
    return cache.renderCss(theme)
  } finally {
    removeTempDirectory(directory)
  }
}

test('a long title takes more lines, and what follows it is not cut off', { skip }, async () => {
  const css = await styles()
  const long = 'packages/compiler/src/some-long-directory/a-long-file-name-without-spaces.test.ts'
  for (const [name, props] of [
    ['CodeDiff', { patch: '@@ -1 +1 @@\n-old\n+new' }],
    ['ImageAnnotator', { src: 'data:,', alt: 'Plan' }],
    ['AudioWaveform', { peaks: [1], durationMs: 9000 }],
    [
      'TraceWaterfall',
      { spans: [{ ...spans('error').spans[0], label: long }], defaultSelectedId: 'p' },
    ],
    [
      'GanttChart',
      {
        tasks: [{ id: '1', title: long, start: { year: 2027, month: 1, day: 4 }, effort: 1 }],
        defaultSelectedTaskId: '1',
      },
    ],
    [
      'ResourceScheduler',
      {
        resources: [{ id: 'r', name: 'Room' }],
        bookings: [{ id: '1', resourceId: 'r', title: long, startMin: 540, endMin: 660 }],
        defaultSelectedBookingId: '1',
      },
    ],
  ])
    await open(name, { ...props, title: long }, async (page) => {
      await page.addStyleTag({ content: `${css} #root { width: 300px }` })
      const cut = await page.evaluate(() => {
        const frame = document.querySelector('#root > *').getBoundingClientRect()
        const walk = document.createTreeWalker(
          document.querySelector('#root'),
          NodeFilter.SHOW_TEXT,
        )
        const past = []
        while (walk.nextNode()) {
          // What is in a box that scrolls can be reached.
          let box = walk.currentNode.parentElement
          while (box && !/auto|scroll/.test(getComputedStyle(box).overflowX))
            box = box.parentElement
          const range = document.createRange()
          range.selectNodeContents(walk.currentNode)
          if (!box && range.getBoundingClientRect().right > frame.right + 1)
            past.push(walk.currentNode.data)
        }
        return past
      })
      assert.deepEqual(cut, [], name)
    })
})

test('ResourceScheduler restores focus when clearing a booking or free slot', {
  skip,
}, async () => {
  const props = {
    resources: [
      { id: 'a', name: 'Room A' },
      { id: 'b', name: 'Room B' },
    ],
    bookings: [
      { id: 'b1', resourceId: 'a', title: 'Standup', startMin: 540, endMin: 600 },
      { id: 'b2', resourceId: 'b', title: 'Overlap 1', startMin: 540, endMin: 660 },
      { id: 'b3', resourceId: 'b', title: 'Overlap 2', startMin: 600, endMin: 720 },
    ],
    startMin: 540,
    endMin: 720,
    stepMin: 60,
  }
  await open('ResourceScheduler', props, async (page) => {
    await page.getByRole('button', { name: /^Room A: Standup/ }).click()
    await button(page, 'Clear').click()
    assert.match(await focused(page), /^Room A: Standup/)

    await page
      .getByRole('button', { name: /^Select free slot for Room A,/ })
      .first()
      .click()
    await button(page, 'Clear').click()
    assert.match(await focused(page), /^Select free slot for Room A,/)

    // When a selected non-conflicting booking is hidden by Conflicts only, Clear falls back to the filter toggle.
    await page.getByRole('button', { name: /^Room A: Standup/ }).click()
    await button(page, 'Conflicts only').click()
    await button(page, 'Clear').click()
    assert.equal(await focused(page), 'Conflicts only')
  })
})

test('TraceWaterfall restores focus on Expand all and hides it for a new trace', {
  skip,
}, async () => {
  await open('TraceWaterfall', spans('ok'), async (page, draw) => {
    await button(page, 'Collapse Parent').click()
    await button(page, 'Expand all').click()
    assert.equal(await focused(page), 'Collapse Parent')
    assert.equal(await button(page, 'Expand all').count(), 0)

    await button(page, 'Collapse Parent').click()
    await button(page, 'Expand all').waitFor()
    await draw({
      spans: [{ id: 'other', label: 'Other', startMs: 0, durationMs: 40 }],
    })
    await button(page, 'Expand all').waitFor({ state: 'detached' })
  })
})

test('DataGrid keeps focus across Undo/Redo, closes Paste on Escape, and unlocks arrows if an edited row disappears', {
  skip,
}, async () => {
  const { defaultRows, ...rest } = grid
  await open('DataGrid', { ...rest, rows: defaultRows }, async (page, draw) => {
    // Closing Paste TSV with Escape restores focus to the Paste TSV button.
    await button(page, 'Paste TSV').click()
    assert.equal(await focused(page), 'TSV paste input')
    await page.keyboard.press('Escape')
    await page.getByLabel('TSV paste input').waitFor({ state: 'detached' })
    assert.equal(await focused(page), 'Paste TSV')

    // Removing the row being edited must not leave arrow-key navigation stuck.
    await button(page, 'Row 2 Count: 2').click()
    assert.equal(await focused(page), 'Edit row 2 Count')
    await draw({ ...rest, rows: defaultRows.slice(0, 1) })
    await button(page, 'Row 1 Count: 1').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await focused(page), 'Row 1 Kind: a')
  })

  await open('DataGrid', grid, async (page) => {
    await button(page, 'Row 1 Count: 1').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('9')
    await page.keyboard.press('Enter')

    // Undoing the final step disables Undo and moves focus to Redo, and vice versa.
    await button(page, 'Undo').click()
    assert.equal(await button(page, 'Undo').isDisabled(), true)
    assert.equal(await focused(page), 'Redo')
    await page.keyboard.press('Enter')
    assert.equal(await button(page, 'Redo').isDisabled(), true)
    assert.equal(await focused(page), 'Undo')
  })
})

test('NumberInput moves focus to the spinbutton when a step button disables at its bound', {
  skip,
}, async () => {
  await open(
    'NumberInput',
    { accessibilityLabel: 'Quantity', defaultValue: 2, min: 1, max: 3 },
    async (page) => {
      await button(page, 'Decrease Quantity').click()
      assert.equal(await button(page, 'Decrease Quantity').isDisabled(), true)
      assert.equal(await focused(page), 'Quantity')

      await button(page, 'Increase Quantity').click()
      await button(page, 'Increase Quantity').click()
      assert.equal(await button(page, 'Increase Quantity').isDisabled(), true)
      assert.equal(await focused(page), 'Quantity')
    },
  )
})

test('DataGrid keeps focus predictable across live row inserts, reorders, removals, empty state, and external focus', {
  skip,
}, async () => {
  const { defaultRows: _unused, ...rest } = grid
  const rA = { id: 'a', count: 1, kind: 'a' }
  const rB = { id: 'b', count: 2, kind: 'b' }
  const rC = { id: 'c', count: 3, kind: 'a' }
  const rZ = { id: 'z', count: 0, kind: 'a' }
  const tabStop = (page) =>
    page.evaluate(() => {
      const el = document.querySelector('[role="grid"] [tabindex="0"]')
      return el ? (el.getAttribute('aria-label') ?? el.textContent?.trim()) : null
    })
  const watchStatus = (page) =>
    page.evaluate(() => {
      window.__statusUpdates = []
      const seen = new Map()
      const scan = () => {
        for (const el of document.querySelectorAll(
          '[role="status"], [role="alert"], [aria-live]',
        )) {
          const text = (el.textContent ?? '').trim()
          if (seen.get(el) !== text) {
            seen.set(el, text)
            if (text) window.__statusUpdates.push(text)
          }
        }
      }
      scan()
      new MutationObserver(scan).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      })
    })

  // Insert before focus, reorder (both sibling move and focused move), and editing across insert.
  await open('DataGrid', { ...rest, rows: [rA, rB] }, async (page, draw) => {
    await watchStatus(page)
    await button(page, 'Row 2 Count: 2').focus()
    await draw({ ...rest, rows: [rZ, rA, rB] })
    await button(page, 'Row 3 Count: 2').waitFor()
    assert.equal(await focused(page), 'Row 3 Count: 2')
    assert.equal(await tabStop(page), 'Row 3 Count: 2')
    await page.keyboard.press('ArrowRight')
    assert.equal(await focused(page), 'Row 3 Kind: b')

    await button(page, 'Row 3 Count: 2').focus()
    await draw({ ...rest, rows: [rC, rA, rB] })
    await button(page, 'Row 1 Count: 3').waitFor()
    assert.equal(await focused(page), 'Row 3 Count: 2')
    assert.equal(await tabStop(page), 'Row 3 Count: 2')

    await draw({ ...rest, rows: [rB, rC, rA] })
    await button(page, 'Row 1 Count: 2').waitFor()
    assert.equal(await focused(page), 'Row 1 Count: 2')
    assert.equal(await tabStop(page), 'Row 1 Count: 2')
    await page.keyboard.press('ArrowRight')
    assert.equal(await focused(page), 'Row 1 Kind: b')

    // Editing a row follows its stable key when another row inserts above it.
    await button(page, 'Row 1 Count: 2').click()
    assert.equal(await focused(page), 'Edit row 1 Count')
    await draw({ ...rest, rows: [rZ, rB, rC, rA] })
    await page.getByLabel('Edit row 2 Count').waitFor()
    assert.equal(await focused(page), 'Edit row 2 Count')
    await page.keyboard.press('Escape')
    assert.equal(await focused(page), 'Row 2 Count: 2')
    assert.deepEqual(await page.evaluate(() => window.__statusUpdates), [])
  })

  // Remove focused middle row -> next row; remove focused last row -> previous row; empty -> Copy TSV.
  await open('DataGrid', { ...rest, rows: [rA, rB, rC] }, async (page, draw) => {
    await watchStatus(page)
    await button(page, 'Row 2 Count: 2').focus()
    await draw({ ...rest, rows: [rA, rC] })
    await button(page, 'Row 2 Count: 3').waitFor()
    assert.equal(await focused(page), 'Row 2 Count: 3')
    assert.equal(await tabStop(page), 'Row 2 Count: 3')

    // Removing the last row moves focus to the previous remaining row.
    await draw({ ...rest, rows: [rA] })
    await button(page, 'Row 2 Count: 3').waitFor({ state: 'detached' })
    assert.equal(await focused(page), 'Row 1 Count: 1')
    assert.equal(await tabStop(page), 'Row 1 Count: 1')

    // Emptying the grid moves focus to the Copy TSV toolbar control.
    await draw({ ...rest, rows: [] })
    await page.getByText('No rows to display.', { exact: true }).waitFor()
    assert.equal(await focused(page), 'Copy TSV')
    assert.equal(await tabStop(page), null)
    assert.deepEqual(await page.evaluate(() => window.__statusUpdates), [])
  })

  // Replacement after the user moved focus outside the grid must never steal focus.
  await open('DataGrid', { ...rest, rows: [rA, rB] }, async (page, draw) => {
    await button(page, 'Row 2 Count: 2').focus()
    await button(page, 'Copy TSV').focus()
    await draw({ ...rest, rows: [rC] })
    await button(page, 'Row 1 Count: 3').waitFor()
    assert.equal(await focused(page), 'Copy TSV')
    await draw({ ...rest, rows: [] })
    await page.getByText('No rows to display.', { exact: true }).waitFor()
    assert.equal(await focused(page), 'Copy TSV')
  })
})

test('a GanttChart bar is as wide as its effort needs, and is reached and chosen by keyboard', {
  skip,
}, async () => {
  // January 7, 2027 is a Thursday, so the second three days go over a weekend.
  const day = (at) => ({ year: 2027, month: 1, day: at })
  const props = {
    locale: 'en-US',
    tasks: [
      { id: 'a', title: 'Before', start: day(4), effort: 3 },
      { id: 'b', title: 'Over', start: day(7), effort: 3, dependsOn: ['a'] },
    ],
  }
  await open('GanttChart', props, async (page) => {
    const before = page.getByRole('button', { name: /^Before, Monday, January 4, 2027 to Wed/ })
    const over = page.getByRole('button', { name: /^Over, Thursday, January 7, 2027 to Mon/ })
    const width = (bar) => bar.evaluate((node) => Number.parseFloat(node.style.width))
    assert.equal(await width(before), 108)
    assert.equal(await width(over), 180)
    await page.getByRole('radio', { name: 'Week' }).click()
    assert.equal(await width(over), 70)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    assert.equal(await over.getAttribute('aria-pressed'), 'true')
    await page.getByText('after: Before', { exact: true }).waitFor()
    await page.keyboard.press('Enter')
    assert.equal(await page.getByText('after: Before', { exact: true }).count(), 0)
  })
})

const gantt = {
  locale: 'en-US',
  today: { year: 2027, month: 1, day: 4 },
  tasks: [
    { id: 'a', title: 'First', start: { year: 2027, month: 1, day: 4 }, effort: 3 },
    { id: 'b', title: 'Second', start: { year: 2027, month: 1, day: 11 }, effort: 1 },
  ],
}
const changes = (page) =>
  page.evaluate(() =>
    (window.changes ?? []).map(([{ id, start, effort }]) => [id, start.day, effort]),
  )

for (const dir of ['ltr', 'rtl'])
  test(`a mouse moves a GanttChart bar and changes its ends, ${dir}`, { skip }, async () => {
    const css = await styles()
    await open('EditableGantt', gantt, async (page) => {
      await page.addStyleTag({ content: `${css} #root { width: 1300px }` })
      await page.setViewportSize({ width: 1400, height: 700 })
      await page.evaluate((to) => {
        document.documentElement.dir = to
      }, dir)
      // Direction is read where the chart is laid out, which a page does once.
      await page.evaluate(() => window.draw('GanttChart', { tasks: [] }))
      await page.evaluate((props) => window.draw('EditableGantt', props), gantt)
      const forward = dir === 'rtl' ? -1 : 1
      const bar = page.getByRole('button', { name: /^First/ })
      const box = async () => await bar.boundingBox()
      const drag = async (x, y, days) => {
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x + (forward * days * 36) / 2, y)
        await page.mouse.move(x + forward * days * 36, y)
        assert.deepEqual(await changes(page), seen, 'nothing is said before it is let go')
        await page.mouse.up()
        seen = await changes(page)
      }
      let seen = []

      // Three days on from Monday it begins on Thursday, and goes over the weekend.
      let at = await box()
      await drag(at.x + at.width / 2, at.y + 10, 3)
      assert.deepEqual(seen, [['a', 7, 3]])
      assert.equal((await box()).width, 180)
      await page
        .getByRole('status')
        .getByText(/^First, Thursday, January 7, 2027 to Mon/)
        .waitFor()
      assert.equal(await bar.getAttribute('aria-pressed'), 'true')

      // Its end, which is beside the bar: to Wednesday.
      at = await box()
      const after = dir === 'rtl' ? at.x - 12 : at.x + at.width + 12
      await drag(after, at.y + 10, 2)
      assert.deepEqual(seen.at(-1), ['a', 7, 5])
      // And its start: to Friday.
      at = await box()
      const before = dir === 'rtl' ? at.x + at.width + 12 : at.x - 12
      await drag(before, at.y + 10, 1)
      assert.deepEqual(seen.at(-1), ['a', 8, 4])
      assert.equal(seen.length, 3)

      // A press that does not go anywhere chooses, and changes nothing.
      at = await box()
      await page.mouse.click(at.x + at.width / 2, at.y + 10)
      assert.equal(await bar.getAttribute('aria-pressed'), 'false')
      assert.equal((await changes(page)).length, 3)
    })
  })

test('a GanttChart is changed by keys and buttons, and a task is drawn on the empty row', {
  skip,
}, async () => {
  const css = await styles()
  await open('EditableGantt', gantt, async (page) => {
    await page.addStyleTag({ content: `${css} #root { width: 1300px }` })
    await page.setViewportSize({ width: 1400, height: 700 })
    const bar = page.getByRole('button', { name: /^Second/ })
    await bar.focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Shift+ArrowRight')
    assert.deepEqual(await changes(page), [
      ['b', 8, 1],
      ['b', 8, 2],
    ])
    assert.ok(await bar.evaluate((node) => node === document.activeElement))
    await button(page, 'Shorter').click()
    await button(page, 'Later').click()
    assert.deepEqual((await changes(page)).slice(2), [
      ['b', 8, 1],
      ['b', 11, 1],
    ])
    assert.ok(await button(page, 'Shorter').isDisabled(), 'a day is the least')

    // From the second Thursday to the Tuesday after, under the last bar.
    const last = await bar.boundingBox()
    const thursday = last.x + 3.5 * 36
    await page.mouse.move(thursday, last.y + 60)
    await page.mouse.down()
    await page.mouse.move(thursday + 5 * 36, last.y + 60)
    await page.getByText('4 person-days', { exact: true }).waitFor()
    await page.mouse.up()
    await page
      .getByRole('button', { name: /^New, Thursday, January 14, 2027 to Tuesday, January 19/ })
      .waitFor()
    await button(page, 'Add task').click()
    await page.getByRole('button', { name: /^New, Monday, January 4, 2027/ }).waitFor()
  })
})

test('a finger scrolls a GanttChart from any bar but the chosen one', { skip }, async () => {
  const css = await styles()
  await open('EditableGantt', { ...gantt, defaultSelectedTaskId: 'b' }, async (page) => {
    await page.addStyleTag({ content: css })
    // What a browser asks before a finger that moves is the page's or its own.
    const claimed = (name) =>
      page.getByRole('button', { name }).evaluate((node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return getComputedStyle(document.elementFromPoint(x + width / 2, y + height / 2))
          .touchAction
      })
    assert.notEqual(await claimed(/^First/), 'none')
    assert.equal(await claimed(/^Second/), 'none')
  })
})
