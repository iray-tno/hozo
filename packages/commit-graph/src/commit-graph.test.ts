import assert from 'node:assert/strict'
import test from 'node:test'
import { HozoI18nProvider } from '@hozo/behaviors'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  CommitGraph,
  type CommitGraphNode,
  type CommitGraphSegment,
  lanePath,
  layoutCommitGraph,
} from './index.ts'

/** `'d: c b'` is commit `d` with the parents `c` and `b`. */
const history = (...lines: string[]): CommitGraphNode[] =>
  lines.map((line) => {
    const [id = '', parents = ''] = line.split(':')
    return { id, parents: parents.split(' ').filter(Boolean) }
  })
const lines = (segments: CommitGraphSegment[]) =>
  segments.map(({ kind, lane }) => `${kind} ${lane}`).sort()
const drawn = (commits: CommitGraphNode[]) =>
  layoutCommitGraph(commits).rows.map((row) => [row.commit.id, row.lane, lines(row.segments)])

test('a straight history is one lane', () => {
  const { rows, laneCount } = layoutCommitGraph(history('c: b', 'b: a', 'a:'))
  assert.equal(laneCount, 1)
  assert.deepEqual(
    rows.map((row) => [row.lane, row.color, lines(row.segments)]),
    [
      [0, 0, ['out 0']],
      [0, 0, ['in 0', 'out 0']],
      [0, 0, ['in 0']],
    ],
  )
})

test('a merge opens a lane, and the commit it was made from closes it', () => {
  assert.deepEqual(drawn(history('d: c b', 'c: a', 'b: a', 'a:')), [
    ['d', 0, ['out 0', 'out 1']],
    ['c', 0, ['in 0', 'out 0', 'pass 1']],
    ['b', 1, ['in 1', 'out 1', 'pass 0']],
    ['a', 0, ['in 0', 'in 1']],
  ])
})

test('a merge of a branch that is already drawn joins its lane', () => {
  // `t` is the tip of a branch on `b`, which `m` merges too.
  assert.deepEqual(drawn(history('t: b', 'm: a b', 'b: a', 'a:')), [
    ['t', 0, ['out 0']],
    ['m', 1, ['out 0', 'out 1', 'pass 0']],
    ['b', 0, ['in 0', 'out 0', 'pass 1']],
    ['a', 0, ['in 0', 'in 1']],
  ])
})

test('every line that leaves a row arrives in the next, in the same lane and colour', () => {
  // A generated history, since the mistakes here are in shapes nobody writes down.
  let seed = 7
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647
    return seed % below
  }
  const size = 400
  const commits = Array.from({ length: size }, (_, at) => ({
    id: `${at}`,
    parents: Array.from({ length: random(4) }, () => `${at + 1 + random(12)}`),
  }))
  const { rows, laneCount } = layoutCommitGraph(commits)
  const at = (kinds: string[], segments: CommitGraphSegment[] = []) =>
    [
      ...new Set(segments.filter((s) => kinds.includes(s.kind)).map((s) => `${s.lane}/${s.color}`)),
    ].sort()
  let merges = 0
  rows.forEach((row, index) => {
    if (index > 0)
      assert.deepEqual(
        at(['pass', 'in'], row.segments),
        at(['pass', 'out'], rows[index - 1]?.segments),
      )
    // Nothing goes through the commit itself.
    assert.ok(!row.segments.some((s) => s.kind === 'pass' && s.lane === row.lane))
    assert.ok(row.segments.every((s) => s.lane < laneCount))
    assert.equal(
      row.segments.filter((s) => s.kind === 'out').length,
      new Set(row.commit.parents).size,
    )
    if (row.segments.filter((s) => s.kind === 'out').length > 1) merges++
  })
  assert.ok(merges > 50, `only ${merges} merges, so this would pass vacuously`)

  // And a page more of it changes no row above.
  assert.deepEqual(layoutCommitGraph(commits.slice(0, 150)).rows, rows.slice(0, 150))
})

test('two lines side by side have two colours while there are enough', () => {
  const { rows } = layoutCommitGraph(history('a: z', 'b: z', 'c: z', 'd: z'), { colorCount: 4 })
  assert.deepEqual(
    rows.map((row) => row.color),
    [0, 1, 2, 3],
  )
  assert.ok(
    layoutCommitGraph(history('a: z', 'b: z', 'c: z'), { colorCount: 2 }).rows.every(
      (row) => row.color < 2,
    ),
  )
})

test('input git does not print is drawn without a stray line', () => {
  // A parent above its child, a commit twice, a parent twice, and itself.
  assert.deepEqual(drawn(history('a:', 'b: a', 'b: c', 'c: d d', 'd: d')), [
    ['a', 0, []],
    ['b', 0, []],
    ['c', 0, ['out 0']],
    ['d', 0, ['in 0']],
  ])
  assert.deepEqual(layoutCommitGraph([]), { rows: [], laneCount: 0 })
})

test('a line leaves and enters a row upright, whatever its shape', () => {
  const commit = { x: 8, y: 22 }
  const edge = { x: 40, y: 44 }
  assert.equal(lanePath({ shape: 'curve', commit, edge }), 'M8 22C8 35.2 40 30.8 40 44')
  assert.equal(lanePath({ shape: 'elbow', commit, edge }), 'M8 22H30Q40 22 40 32V44')
  assert.equal(lanePath({ shape: 'angle', commit, edge }), 'M8 22L40 44')
  // Up and to the left, from the side of a ring.
  assert.equal(
    lanePath({ shape: 'elbow', commit: { x: 40, y: 22 }, edge: { x: 8, y: 0 }, gap: 5 }),
    'M35 22H18Q8 22 8 12V0',
  )
  for (const shape of ['curve', 'elbow', 'angle'] as const)
    assert.match(lanePath({ shape, commit, edge: { x: 8, y: 0 }, gap: 5 }), /^M8 17L8 0$/)
})

const COMMITS = [
  {
    id: 'm',
    parents: ['a', 'b'],
    subject: 'Merge it',
    author: 'Mei',
    date: 'Today',
    refs: [{ name: 'main', kind: 'head' as const }],
  },
  { id: 'b', parents: ['a'], subject: 'Fix it' },
  { id: 'a', parents: [], subject: 'Start' },
]

test('rows are plain until something can be selected', () => {
  const plain = renderToStaticMarkup(createElement(CommitGraph, { commits: COMMITS }))
  assert.match(plain, /<ul[^>]* aria-label="Commit graph"/)
  assert.doesNotMatch(plain, /<button/)
  // The words say it all: a reader gets no drawing, and no dot of the caller's.
  assert.equal(plain.match(/<div aria-hidden="true"[^>]*><svg/g)?.length, COMMITS.length)

  const html = renderToStaticMarkup(
    createElement(CommitGraph, { commits: COMMITS, selectedId: 'b', onSelectCommit: () => {} }),
  )
  assert.match(html, /aria-label="Merge it, merge commit, current branch main, Mei, Today"/)
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1)
})

test('the render props and the sizes replace what is drawn', () => {
  const html = renderToStaticMarkup(
    createElement(CommitGraph, {
      commits: COMMITS,
      laneWidth: 30,
      rowHeight: 50,
      lineShape: 'angle',
      laneColors: ['red', 'blue'],
      defaultSelectedId: 'm',
      renderCommit: (commit) => `words of ${commit.id}`,
      renderNode: (commit) => (commit.id === 'b' ? 'NODE' : undefined),
      renderDetails: (commit) => `details of ${commit.id}`,
      getCommitLabel: (commit) => `label of ${commit.id}`,
    }),
  )
  for (const expected of [
    /words of m/,
    /details of m/,
    /label of a/,
    /width:60px/,
    /stroke="blue"/,
  ])
    assert.match(html, expected)
  assert.equal(html.match(/NODE/g)?.length, 1)
  assert.equal(html.match(/aria-expanded="true"/g)?.length, 1)
  assert.doesNotMatch(html, /details of b|Merge it|aria-pressed/)
})

test('the words are the application’s to translate', () => {
  const value = { translate: () => '訳' }
  const say = (element: ReactElement) =>
    renderToStaticMarkup(createElement(HozoI18nProvider, { value }, element))
  assert.match(say(createElement(CommitGraph, { commits: [] })), />訳</)
  assert.match(
    say(createElement(CommitGraph, { commits: COMMITS, onSelectCommit: () => {} })),
    /aria-label="Merge it, 訳, 訳, Mei, Today"/,
  )
})
