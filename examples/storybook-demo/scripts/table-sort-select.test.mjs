// #3004. Sorting and choosing rows by keyboard, and both at once.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, test } from 'node:test'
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
if (process.env.CI) assert.ok(executablePath, 'CI requires Table browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React, {useState} from 'react'; import {createRoot} from 'react-dom/client';
      import {Table, TableBody, TableCell, TableHeader, TableRow, TableSelectCell, TableSelectHead,
        TableSortHead} from './packages/ui/src/table.tsx';
      import {useRowSelection} from './packages/patterns/src/row-selection.ts';
      const data = [{id: 'b', size: 1}, {id: 'a', size: 3}, {id: 'c', size: 2}];
      function App() {
        const [sort, setSort] = useState(null);
        const rows = sort ? [...data].sort((x, y) => (sort.column === 'size' ? x.size - y.size
          : x.id < y.id ? -1 : 1) * (sort.direction === 'ascending' ? 1 : -1)) : data;
        const selection = useRowSelection({rows: rows.map((row) => ({value: row.id}))});
        return <Table><TableHeader><TableRow>
          <TableSelectHead {...selection.all} label="All" />
          <TableSortHead column="id" sort={sort} onSortChange={setSort}>Name</TableSortHead>
          <TableSortHead column="size" sort={sort} onSortChange={setSort}>Size</TableSortHead>
        </TableRow></TableHeader><TableBody>{rows.map((row) => <TableRow key={row.id}>
          <TableSelectCell {...selection.row(row.id)} label={row.id} />
          <TableCell>{row.id}</TableCell><TableCell>{row.size}</TableCell>
        </TableRow>)}</TableBody></Table> }
      createRoot(document.querySelector('#root')).render(<App />);`,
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
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
})
after(async () => {
  await browser?.close()
})

async function open(run) {
  const page = await browser.newPage()
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: script })
    await page.waitForSelector('table')
    await run(page)
  } finally {
    await page.close()
  }
}
const now = (page) =>
  page.evaluate(() => ({
    sorted: [...document.querySelectorAll('th')].map((cell) => cell.getAttribute('aria-sort')),
    rows: [...document.querySelectorAll('tbody tr')].map((row) => row.textContent).join(' '),
    // The header's box first, then each row's, in the order they are shown.
    boxes: [...document.querySelectorAll('[role=checkbox]')].map((box) =>
      box.getAttribute('aria-checked'),
    ),
    focused:
      document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent,
  }))

test(
  'a header sorts by keyboard, turns round, and gives aria-sort to one column',
  { skip: !executablePath },
  () =>
    open(async (page) => {
      const empty = ['false', 'false', 'false', 'false']
      assert.deepEqual((await now(page)).sorted, [null, null, null])
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      const byName = { rows: 'a3 b1 c2', boxes: empty, focused: 'Name' }
      assert.deepEqual(await now(page), { ...byName, sorted: [null, 'ascending', null] })
      await page.keyboard.press('Space')
      assert.deepEqual(await now(page), {
        ...byName,
        rows: 'c2 b1 a3',
        sorted: [null, 'descending', null],
      })
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      const bySize = await now(page)
      assert.deepEqual(bySize.sorted, [null, null, 'ascending'])
      assert.equal(bySize.rows, 'b1 c2 a3')
    }),
)

test('a chosen row stays chosen when the order changes', { skip: !executablePath }, () =>
  open(async (page) => {
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    const chosen = await now(page)
    assert.equal(chosen.focused, 'b')
    assert.deepEqual(chosen.boxes, ['mixed', 'true', 'false', 'false'])
    for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    assert.deepEqual((await now(page)).boxes, ['mixed', 'false', 'true', 'false'])
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Space')
    assert.deepEqual((await now(page)).boxes, ['true', 'true', 'true', 'true'])
    await page.keyboard.press('Space')
    assert.deepEqual((await now(page)).boxes, ['false', 'false', 'false', 'false'])
  }),
)
