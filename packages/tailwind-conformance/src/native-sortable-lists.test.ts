// A row that moves between two Native lists of a SortableScope (#2723).
//
// The Android smoke run drags one with a real finger. What is here is what
// that run cannot see or cannot reach: the actions a screen reader is
// offered, where focus is sent, what is announced, and the calls a drag makes
// when the app refuses it. Boxes are handed to the lists, since nothing lays
// them out.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { afterEach, test } from 'node:test'

import './native-render.ts'

const require = createRequire(import.meta.url)

type Props = Record<string, unknown>
interface Instance {
  type: unknown
  props: Props
  parent: Instance | null
  findAll: (match: (node: Instance) => boolean) => Instance[]
}
const renderer = require('react-test-renderer') as {
  create: (
    element: unknown,
    options: { createNodeMock: (element: { props: Props }) => unknown },
  ) => { root: Instance; unmount: () => void }
  act: (callback: () => void | Promise<void>) => Promise<void>
}
const react = require('react') as {
  createElement: (type: unknown, props?: unknown, ...children: unknown[]) => unknown
  useState: <T>(initial: T) => [T, (next: T | ((current: T) => T)) => void]
}
const { SortableHandle, SortableList } = require('../../patterns/src/sortable-list.native.tsx')
const { SortableScope } = require('../../patterns/src/sortable-scope.native.tsx')
const { SortableTarget } = require('../../patterns/src/sortable-target.native.tsx')
const native = require('react-native') as {
  AccessibilityInfo: {
    __hozoFocused: { label?: string }[]
    announceForAccessibility: (text: string) => void
  }
  Animated: { __hozoTimings: { value: { x: unknown }; config: { toValue: Point } }[] }
}

interface Point {
  x: number
  y: number
}
type Board = Record<string, string[]>

// Columns 100 wide at x = 0 and 120, 50 down the window; rows of 40.
const COLUMNS: Record<string, number> = { 'To do': 0, Done: 120 }
const TOP = 50

const nextFrame = (callback: (now: number) => void) =>
  setTimeout(() => callback(performance.now()), 1) as unknown as number
Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
  requestAnimationFrame: nextFrame,
  cancelAnimationFrame: (id: number) => clearTimeout(id),
})

// A drag left running by a failed assertion would keep the process alive.
let unmount: (() => Promise<void>) | undefined
afterEach(async () => {
  await unmount?.()
  unmount = undefined
})

async function mount(
  initial: Board,
  { refuse = false, doneDisabled = false, preview = false, trash = false } = {},
) {
  const moves: unknown[] = []
  const spoken: string[] = []
  native.AccessibilityInfo.announceForAccessibility = (text) => void spoken.push(text)
  native.AccessibilityInfo.__hozoFocused.length = 0
  let board = initial
  let change: (next: Board) => void = () => {}
  function App() {
    const [lists, setLists] = react.useState(initial)
    board = lists
    change = setLists
    const column = (id: string, label: string) =>
      react.createElement(SortableList, {
        key: id,
        id,
        accessibilityLabel: label,
        disabled: id === 'done' && doneDisabled,
        items: lists[id],
        keyExtractor: (item: string) => item,
        itemLabel: (item: string) => item,
        onReorder: (detail: { from: number; to: number }) => {
          moves.push(detail)
          if (refuse) return
          setLists((current) => {
            const items = [...(current[id] ?? [])]
            items.splice(detail.to, 0, ...items.splice(detail.from, 1))
            return { ...current, [id]: items }
          })
        },
        renderItem: ({ item }: { item: string }) =>
          react.createElement(SortableHandle, { accessibilityLabel: item }, item),
        renderPreview: preview
          ? ({ item }: { item: string }) => react.createElement('Chip', { item })
          : undefined,
      })
    return react.createElement(
      SortableScope,
      {
        onMove: (move: {
          key: string
          from: { list: string }
          to: { list: string; index: number }
        }) => {
          moves.push(move)
          if (refuse) return
          setLists((current) => {
            const to = [...(current[move.to.list] ?? [])]
            to.splice(move.to.index, 0, move.key)
            const from = (current[move.from.list] ?? []).filter((item) => item !== move.key)
            return { ...current, [move.from.list]: from, [move.to.list]: to }
          })
        },
      },
      column('todo', 'To do'),
      column('done', 'Done'),
      trash &&
        react.createElement(
          SortableTarget,
          {
            id: 'trash',
            accessibilityLabel: 'Trash',
            onDrop: (drop: { key: string; from: { list: string } }) => {
              moves.push(drop)
              setLists((current) => ({
                ...current,
                [drop.from.list]: (current[drop.from.list] ?? []).filter(
                  (item) => item !== drop.key,
                ),
              }))
            },
          },
          ({ over }: { over: boolean }) => (over ? 'release' : 'trash'),
        ),
    )
  }
  const boxOf = (label: string) => {
    const column = Object.entries({ todo: 'To do', done: 'Done' }).find(([id]) =>
      board[id]?.includes(label),
    )
    if (!column) return undefined
    const at = board[column[0]]?.indexOf(label) ?? 0
    return [COLUMNS[column[1]] ?? 0, TOP + at * 40, 100, 40] as const
  }
  const tree: { current?: { root: Instance; unmount: () => void } } = {}
  await renderer.act(() => {
    tree.current = renderer.create(react.createElement(App), {
      createNodeMock: ({ props }) => {
        // The target: 240 to 300 across, level with the first row.
        if (props.collapsable === false && props.pointerEvents === undefined) {
          return {
            measureInWindow: (ready: (...box: number[]) => void) => ready(240, TOP, 60, 60),
          }
        }
        const label = props.accessibilityLabel as string | undefined
        return {
          label,
          // The root view starts 24 below the window, as under a status bar.
          measure: (ready: (...box: number[]) => void) => {
            const [x, y, width, height] = boxOf(label ?? '') ?? [0, 0, 0, 0]
            ready(0, 0, width, height, x, y - 24)
          },
          measureInWindow: (ready: (...box: number[]) => void) => {
            if (label === undefined) ready(0, 0, 400, 800)
            else if (label in COLUMNS) ready(COLUMNS[label] ?? 0, TOP, 100, 200)
            else ready(...(boxOf(label) ?? [0, 0, 0, 0]))
          },
        }
      },
    })
  })
  const root = (tree.current as { root: Instance }).root
  const isHost = (node: Instance) => typeof node.type === 'string'
  // The row's own handle comes first; a copy in the layer, after it.
  const handles = (label: string) =>
    root.findAll(
      (node) =>
        isHost(node) &&
        node.props.accessibilityLabel === label &&
        node.props.accessibilityRole === 'button',
    )
  const handle = (label: string) => handles(label)[0] as Instance
  const rowOf = (node: Instance) => {
    let row = node.parent
    while (row && row.type !== 'Animated.View') row = row.parent
    return row as Instance
  }
  const transform = (label: string, at = 0) => {
    const row = rowOf(handles(label)[at] as Instance)
    const [x, y] = (row.props.style as unknown[]).flat(9).find((part) => {
      return typeof part === 'object' && part !== null && 'transform' in part
    })!.transform as [{ translateX: { value: number } }, { translateY: { value: number } }]
    return { x: x.translateX, y: y.translateY }
  }
  const layOut = () =>
    renderer.act(() => {
      for (const [, items] of Object.entries(board)) {
        items.forEach((label, index) => {
          const layout = { x: 0, y: index * 40, width: 100, height: 40 }
          ;(rowOf(handle(label)).props.onLayout as (event: unknown) => void)({
            nativeEvent: { layout },
          })
        })
      }
    })
  await layOut()
  unmount = () => renderer.act(() => tree.current?.unmount())
  return {
    moves,
    spoken,
    board: () => board,
    /** The app changes what it shows, with no move to answer. */
    change: (next: Board) => renderer.act(() => change(next)),
    says: (text: string) =>
      root.findAll((node) => node.type === 'Text' && node.props.children === text).length > 0,
    chips: () => root.findAll((node) => node.type === 'Chip').length,
    opacity: (label: string) =>
      Object.assign({}, ...(rowOf(handle(label)).props.style as unknown[]).flat(9)).opacity,
    handle,
    handles,
    layOut,
    /** Where a row is drawn from its place. */
    at: (label: string, index = 0) => {
      const { x, y } = transform(label, index)
      return { x: x.value, y: y.value }
    },
    /** Where its last slide goes. */
    goes: (label: string) => {
      const { x } = transform(label)
      return native.Animated.__hozoTimings.filter(({ value }) => value.x === x).at(-1)?.config
        .toValue
    },
    actions: (label: string) =>
      (handle(label).props.accessibilityActions as { name: string; label: string }[]) ?? [],
    act: (label: string, name: string) =>
      renderer.act(() => {
        ;(handle(label).props.onAccessibilityAction as (event: unknown) => void)({
          nativeEvent: { actionName: name },
        })
      }),
    /** Pressed `from` the row's corner, its middle unless told. */
    finger: async (label: string, to: Point, release: boolean, from = { x: 50, y: 20 }) => {
      const { props } = handle(label)
      const [x, y] = boxOf(label) ?? [0, 0]
      const start = { x0: x + from.x, y0: y - 24 + from.y }
      const send = (name: string, dx = 0, dy = 0) =>
        renderer.act(async () => {
          ;(props[name] as (event: unknown, state: unknown) => void)(
            {},
            { ...start, dx, dy, vx: 0, vy: 0 },
          )
          await new Promise((done) => setTimeout(done, 20))
        })
      await send('onResponderGrant')
      await send('onResponderMove', to.x, to.y)
      return release
        ? send('onResponderRelease', to.x, to.y)
        : { cancel: () => send('onResponderTerminate', to.x, to.y) }
    },
    unmount,
  }
}

test('a screen reader moves a row to another list, and goes with it', async () => {
  const lists = await mount({ todo: ['a', 'b', 'c'], done: ['x'] })
  assert.deepEqual(
    lists.actions('c').map(({ label }) => label),
    ['Move up', 'Move to top', 'Move to Done'],
  )
  assert.deepEqual(
    lists.actions('x').map(({ label }) => label),
    ['Move to To do'],
  )
  const action = lists.actions('c').find(({ label }) => label === 'Move to Done')
  await lists.act('c', action?.name ?? '')
  await renderer.act(() => new Promise((done) => setTimeout(done, 20)))
  assert.deepEqual(lists.board(), { todo: ['a', 'b'], done: ['x', 'c'] })
  assert.deepEqual(lists.moves, [
    { key: 'c', from: { list: 'todo', index: 2 }, to: { list: 'done', index: 1 } },
  ])
  assert.match(lists.spoken.join(), /c moved from To do to Done, position 2 of 2/)
  assert.equal(native.AccessibilityInfo.__hozoFocused.at(-1)?.label, 'c')
  await lists.unmount()
})

test('a disabled list is not offered, and its own rows offer nothing', async () => {
  const lists = await mount({ todo: ['a', 'b'], done: ['x'] }, { doneDisabled: true })
  assert.deepEqual(
    lists.actions('a').map(({ label }) => label),
    ['Move down', 'Move to bottom'],
  )
  assert.deepEqual(lists.actions('x'), [])
  // A drag over it stays with its own list.
  await lists.finger('a', { x: 120, y: 0 }, true)
  assert.deepEqual(lists.moves, [])
  await lists.unmount()
})

test('a finger takes a row to another list, drawn over both', async () => {
  const lists = await mount({ todo: ['a', 'b'], done: ['x', 'y'] })
  const held = await lists.finger('a', { x: 120, y: 10 }, false)
  assert.equal(lists.handles('a').length, 2, 'the row and its copy')
  assert.deepEqual(lists.at('a', 1), { x: 120, y: TOP + 10 }, 'the copy is in the layer')
  assert.deepEqual(lists.goes('b'), { x: 0, y: -40 }, 'b closes the gap')
  assert.deepEqual(lists.goes('y'), { x: 0, y: 40 }, 'y makes room')
  await (held as { cancel: () => Promise<void> }).cancel()
  assert.equal(lists.handles('a').length, 1)
  assert.deepEqual(
    [lists.goes('a'), lists.goes('b'), lists.goes('y')],
    [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
  )
  assert.deepEqual(lists.moves, [])

  await lists.finger('a', { x: 120, y: 10 }, true)
  assert.deepEqual(lists.board(), { todo: ['b'], done: ['x', 'a', 'y'] })
  // Its place is 40 down, and it was let go 10 down.
  assert.deepEqual(lists.at('a'), { x: 0, y: -30 })
  assert.deepEqual(lists.goes('a'), { x: 0, y: 0 })
  assert.deepEqual(
    [lists.at('b'), lists.at('y')],
    [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
  )
  assert.match(lists.spoken.join(), /a dropped from To do in Done, position 2 of 3/)
  await lists.unmount()
})

test('an empty list takes a row, and a refused move sends it home', async () => {
  const empty = await mount({ todo: ['a', 'b'], done: [] })
  await empty.finger('b', { x: 120, y: 60 }, true)
  assert.deepEqual(empty.board(), { todo: ['a'], done: ['b'] })
  await empty.unmount()

  const refused = await mount({ todo: ['a', 'b'], done: ['x'] }, { refuse: true })
  await refused.finger('a', { x: 120, y: 0 }, true)
  assert.equal(refused.moves.length, 1)
  assert.deepEqual(refused.goes('a'), { x: 0, y: 0 })
  assert.deepEqual(refused.goes('b'), { x: 0, y: 0 })
  assert.deepEqual(refused.goes('x'), { x: 0, y: 0 })
  // Nothing is left of it: it can be dragged again.
  await refused.finger('a', { x: 0, y: 45 }, true)
  assert.deepEqual(refused.moves.at(-1), { key: 'a', from: 0, to: 1 })
  await refused.unmount()
})

test('a preview is drawn once, while the row waits where it would land', async () => {
  const lists = await mount({ todo: ['a', 'b'], done: ['x'] }, { preview: true })
  const inside = await lists.finger('a', { x: 0, y: 45 }, false)
  assert.equal(lists.chips(), 1)
  assert.equal(lists.handles('a').length, 1, 'the row is not copied')
  assert.deepEqual(lists.goes('a'), { x: 0, y: 40 })
  assert.equal(lists.opacity('a'), undefined)
  await (inside as { cancel: () => Promise<void> }).cancel()
  assert.equal(lists.chips(), 0)
  assert.deepEqual(lists.goes('a'), { x: 0, y: 0 })

  const over = await lists.finger('a', { x: 120, y: 0 }, false)
  assert.equal(lists.opacity('a'), 0, 'over another list it is not shown in its own')
  await (over as { cancel: () => Promise<void> }).cancel()
  assert.equal(lists.opacity('a'), undefined)
  await lists.finger('a', { x: 120, y: 0 }, true)
  assert.deepEqual(lists.board(), { todo: ['b'], done: ['a', 'x'] })
  assert.equal(lists.chips(), 0)
  await lists.unmount()
})

test('a screen reader stays on a row it moves within its list', async () => {
  const lists = await mount({ todo: ['a', 'b', 'c'], done: [] })
  const before = native.AccessibilityInfo.__hozoFocused.length
  const action = lists.actions('c').find(({ label }) => label === 'Move up')
  await lists.act('c', action?.name ?? '')
  await renderer.act(() => new Promise((done) => setTimeout(done, 20)))
  assert.deepEqual(lists.board(), { todo: ['a', 'c', 'b'], done: [] })
  assert.deepEqual(
    native.AccessibilityInfo.__hozoFocused.slice(before).map(({ label }) => label),
    ['c'],
  )
  // A drag is not a screen reader's, and moves no focus.
  await lists.layOut()
  await lists.finger('a', { x: 0, y: 60 }, true)
  assert.equal(native.AccessibilityInfo.__hozoFocused.length, before + 1)
})

test('a target takes a row from a finger and from a screen reader', async () => {
  const lists = await mount({ todo: ['a', 'b', 'c'], done: [] }, { trash: true })
  const held = await lists.finger('a', { x: 220, y: 0 }, false)
  assert.ok(lists.says('release'))
  await (held as { cancel: () => Promise<void> }).cancel()
  assert.ok(lists.says('trash'))
  await lists.finger('a', { x: 220, y: 0 }, true)
  assert.deepEqual(lists.board(), { todo: ['b', 'c'], done: [] })
  assert.deepEqual(lists.moves, [{ key: 'a', from: { list: 'todo', index: 0 } }])
  assert.ok(lists.says('trash'))

  // The finger has to be inside it, not the middle of the row.
  const edge = await lists.finger('b', { x: 200, y: 0 }, false, { x: 5, y: 20 })
  assert.ok(lists.says('trash'))
  await (edge as { cancel: () => Promise<void> }).cancel()

  const action = lists.actions('c').find(({ label }) => label === 'Drop on Trash')
  await lists.act('c', action?.name ?? '')
  await renderer.act(() => new Promise((done) => setTimeout(done, 20)))
  assert.deepEqual(lists.board(), { todo: ['b'], done: [] })
  assert.match(lists.spoken.join(), /c dropped on Trash/)
  assert.equal(native.AccessibilityInfo.__hozoFocused.at(-1)?.label, 'b')
})

test('rows slide when the app changes the order itself', async () => {
  const lists = await mount({ todo: ['a', 'b', 'c'], done: ['x'] })
  await lists.change({ todo: ['c', 'a', 'b'], done: ['x'] })
  assert.deepEqual(
    ['a', 'b', 'c'].map((label) => lists.at(label)),
    [
      { x: 0, y: -40 },
      { x: 0, y: -40 },
      { x: 0, y: 80 },
    ],
    'each starts where it was',
  )
  for (const label of ['a', 'b', 'c']) assert.deepEqual(lists.goes(label), { x: 0, y: 0 })
  assert.deepEqual(lists.moves, [], 'nobody moved a row')
  await lists.layOut()

  // A row that goes is not a move: the others take their new places at once.
  const slides = native.Animated.__hozoTimings.length
  await lists.change({ todo: ['c', 'b'], done: ['x'] })
  assert.equal(native.Animated.__hozoTimings.length, slides)
  await lists.unmount()
})
