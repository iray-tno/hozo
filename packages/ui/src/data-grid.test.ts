import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  applyTsvPaste,
  createGridHistory,
  DataGrid,
  type DataGridColumn,
  type DataGridRow,
  gridCellAtKey,
  moveGridCell,
  parseGridCellInput,
  parseGridTsv,
  pushGridHistory,
  redoGridHistory,
  serializeGridTsv,
  undoGridHistory,
} from './index.ts'

interface PlanRow {
  [key: string]: string | number | boolean
  id: string
  tier: string
  seats: number
  region: string
  active: boolean
}

const COLUMNS: DataGridColumn<PlanRow>[] = [
  { key: 'tier', header: 'Tier', type: 'text' },
  {
    key: 'seats',
    header: 'Seats',
    type: 'number',
    align: 'end',
    validate: (value) => (typeof value === 'number' && value < 1 ? 'Seats must be >= 1.' : null),
  },
  {
    key: 'region',
    header: 'Region',
    type: 'select',
    options: ['us-east', 'eu-west', 'ap-northeast'],
  },
  { key: 'active', header: 'Active', type: 'boolean' },
]

const ROWS: PlanRow[] = [
  { id: 'p1', tier: 'Starter', seats: 5, region: 'us-east', active: true },
  { id: 'p2', tier: 'Team', seats: 25, region: 'ap-northeast', active: false },
]

test('parseGridCellInput validates numbers, booleans, selects, and custom rules', () => {
  assert.deepEqual(parseGridCellInput('42', COLUMNS[1]!, ROWS[0]!), { ok: true, value: 42 })
  assert.equal(parseGridCellInput('0', COLUMNS[1]!, ROWS[0]!).ok, false)
  assert.equal(parseGridCellInput('abc', COLUMNS[1]!, ROWS[0]!).ok, false)
  assert.deepEqual(parseGridCellInput('eu-west', COLUMNS[2]!, ROWS[0]!), {
    ok: true,
    value: 'eu-west',
  })
  assert.equal(parseGridCellInput('mars', COLUMNS[2]!, ROWS[0]!).ok, false)
  assert.deepEqual(parseGridCellInput('yes', COLUMNS[3]!, ROWS[0]!), { ok: true, value: true })
  assert.equal(parseGridCellInput('maybe', COLUMNS[3]!, ROWS[0]!).ok, false)
})

test('grid history supports push, undo, redo, and clears redo branch on new edit', () => {
  const h0 = createGridHistory(ROWS)
  const edited1 = [{ ...ROWS[0]!, seats: 10 }, ROWS[1]!]
  const edited2 = [{ ...ROWS[0]!, seats: 15 }, ROWS[1]!]
  const h1 = pushGridHistory(h0, edited1)
  const h2 = pushGridHistory(h1, edited2)
  const undone = undoGridHistory(h2)
  assert.equal(undone.present[0]?.seats, 10)
  const redone = redoGridHistory(undone)
  assert.equal(redone.present[0]?.seats, 15)
  const branched = pushGridHistory(undone, [{ ...ROWS[0]!, seats: 99 }, ROWS[1]!])
  assert.equal(branched.future.length, 0)
  assert.equal(branched.present[0]?.seats, 99)
})

test('TSV serialization, parsing, and paste validate and apply rectangular updates', () => {
  const tsv = serializeGridTsv(ROWS, COLUMNS)
  assert.equal(tsv, 'Starter\t5\tus-east\ttrue\nTeam\t25\tap-northeast\tfalse')
  assert.deepEqual(parseGridTsv(tsv), [
    ['Starter', '5', 'us-east', 'true'],
    ['Team', '25', 'ap-northeast', 'false'],
  ])

  const pasted = applyTsvPaste(
    ROWS,
    COLUMNS,
    { row: 0, col: 0 },
    'Pro\t50\teu-west\ttrue\nEnterprise\tbad\tus-east\ttrue',
  )
  assert.equal(pasted.updatedCells, 7)
  assert.equal(pasted.errors.length, 1)
  assert.equal(pasted.rows[0]?.tier, 'Pro')
  assert.equal(pasted.rows[0]?.seats, 50)
  assert.equal(pasted.rows[1]?.tier, 'Enterprise')
  assert.equal(pasted.rows[1]?.seats, 25)
})

test('moveGridCell clamps coordinates within grid bounds', () => {
  assert.deepEqual(moveGridCell({ row: 0, col: 0 }, 'up', 2, 4), { row: 0, col: 0 })
  assert.deepEqual(moveGridCell({ row: 0, col: 0 }, 'down', 2, 4), { row: 1, col: 0 })
  assert.deepEqual(moveGridCell({ row: 1, col: 3 }, 'right', 2, 4), { row: 1, col: 3 })
  assert.deepEqual(moveGridCell({ row: 1, col: 3 }, 'left', 2, 4), { row: 1, col: 2 })
})

test('DataGrid renders toolbar, typed columns, rows, and empty state', () => {
  const html = renderToStaticMarkup(
    createElement(DataGrid<PlanRow>, {
      title: 'Workspace plans',
      columns: COLUMNS,
      defaultRows: ROWS,
      className: 'CUSTOM_GRID',
    }),
  )
  assert.match(html, /aria-label="Data grid: Workspace plans"/)
  assert.match(html, /\bCUSTOM_GRID\b/)
  assert.match(html, /2 rows/)
  assert.match(html, /Undo/)
  assert.match(html, /Redo/)
  assert.match(html, /Copy TSV/)
  assert.match(html, /Paste TSV/)
  assert.match(html, /Starter/)
  assert.match(html, /ap-northeast/)

  const emptyHtml = renderToStaticMarkup(
    createElement(DataGrid<PlanRow>, {
      columns: COLUMNS,
      defaultRows: [],
      emptyMessage: 'No plans configured.',
    }),
  )
  assert.match(emptyHtml, /No plans configured\./)
})

test('gridCellAtKey follows the APG grid keys, and points the way the text runs', () => {
  const at = { row: 1, col: 1 }
  const go = (key: string, options = {}) => gridCellAtKey(at, key, 3, 4, options)
  assert.deepEqual(go('ArrowUp'), { row: 0, col: 1 })
  assert.deepEqual(go('ArrowRight'), { row: 1, col: 2 })
  assert.deepEqual(go('ArrowRight', { rtl: true }), { row: 1, col: 0 })
  assert.deepEqual(go('End'), { row: 1, col: 3 })
  assert.deepEqual(go('Home', { ctrl: true }), { row: 0, col: 0 })
  assert.deepEqual(go('End', { ctrl: true }), { row: 2, col: 3 })
  assert.equal(go('ArrowLeft', { ctrl: true }), null)
  assert.equal(go('Enter'), null)
})

test('an optional number or choice can be left empty, by hand and by paste', () => {
  const row: DataGridRow = { n: 1, s: 'a' }
  const number: DataGridColumn = { key: 'n', header: 'N', type: 'number', optional: true }
  const choice: DataGridColumn = {
    key: 's',
    header: 'S',
    type: 'select',
    options: ['a'],
    optional: true,
  }
  assert.deepEqual(parseGridCellInput(' ', number, row), { ok: true, value: null })
  assert.deepEqual(parseGridCellInput('', choice, row), { ok: true, value: null })
  assert.equal(parseGridCellInput('', { ...number, optional: false }, row).ok, false)
  const asked = { ...number, validate: (value: unknown) => (value === null ? 'Needed.' : null) }
  assert.deepEqual(parseGridCellInput('', asked, row), { ok: false, error: 'Needed.' })
  const pasted = applyTsvPaste([row], [number, choice], { row: 0, col: 0 }, '\t')
  assert.deepEqual(pasted.rows, [{ n: null, s: null }])
  assert.equal(serializeGridTsv(pasted.rows, [number, choice]), '\t')
})
