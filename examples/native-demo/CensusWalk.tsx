// What TalkBack says for elements a person reads but does not operate.
//
// The TalkBack harness moves with Tab, so it hears controls and nothing else:
// a heading, a meter, a count badge and a skeleton are never focused, and
// driving TalkBack's own linear navigation from outside was tried five ways
// and never answered (`android-talkback.sh`). So the app moves the focus
// itself, through the same `moveAccessibilityFocus` the Dialog uses, and
// TalkBack reads each element as it lands.
//
// Opened by `hozonativedemo://census`, which the harness sends with
// `am start` -- under TalkBack a tap is touch exploration, not a press. Each
// step logs `[hozo-census] <name>` before it moves, so the harness can lay
// TalkBack's utterances against the elements by time. Logged, not announced:
// an announcement would itself be what TalkBack says.

import {
  Badge,
  CodeBlock,
  type CodeBlockHandle,
  Heading,
  Link,
  Meter,
  Paragraph,
  Progress,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  View,
} from '@hozo/core'
import { moveAccessibilityFocus } from '@hozo/native'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, findNodeHandle } from 'react-native'

type Target = ComponentRef<typeof View>

/** Long enough for TalkBack to finish reading one element before the next. */
const STEP_MS = 3000
/** For the screen's own announcement to finish before the first step. */
const SETTLE_MS = 4000

const NAMES = [
  'heading',
  'paragraph',
  // A paragraph with a link in it (decision 016). The link is a nested Text,
  // so it is a span of the paragraph's view, not a view of its own: what is
  // focused is the paragraph, and what should be heard is that it holds a link.
  'paragraph-link',
  'meter',
  'badge-count',
  'badge-word',
  'progress',
  'skeleton',
  // A table, which Android has no role or navigation for: a column header,
  // a data cell -- named with its column, "Price, $12" -- and a row header.
  'table-column-header',
  'table-cell',
  'table-row-header',
  // A table that scrolls sideways, which Android can be told the shape of
  // (#525): its first header cell, then a cell in another row.
  'scroll-table-header',
  'scroll-table-cell',
  // A 4000-line windowed CodeBlock (#1643): its first line, then a line
  // thousands of rows past the mounted window, then its last. Each step is
  // `scrollToLine`, which scrolls and then moves focus to the line once it is
  // mounted, so what is heard says whether a line in the new viewport can be
  // focused and read.
  'code-first',
  'code-deep',
  'code-last',
] as const

/**
 * Long enough that the windowed list mounts a small part of it. Each line
 * says its own number, so what TalkBack reads says which line it is on.
 */
const CODE_LINES = Array.from({ length: 4000 }, (_, at) => ({ tokens: `Entry ${at + 1}` }))

/**
 * The table's cells, row by row, for checking that its columns line up. One
 * price changes after the first layout, and is not the widest of its column:
 * the cells that are keep their frame, and React Native sends no layout event
 * for a frame that did not change. A table waiting for one never lines up.
 */
const GRID = [
  ['Item', 'Qty', 'Price'],
  ['Tea', '2', '$8'],
  ['Shortbread', '1', '$12'],
] as const

/**
 * Whether every cell in a column landed at the same x and width, on the
 * device's own layout engine. The column sizing is asserted in tests with
 * `onLayout` fired by hand; this is the one place a real Yoga answers.
 * Logged rather than announced, like the step markers.
 */
function reportTableLayout(cells: (Target | null)[][]) {
  const boxes: { x: number; width: number }[][] = cells.map(() => [])
  let pending = cells.flat().length
  cells.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (!cell) {
        pending -= 1
        return
      }
      cell.measureInWindow((x, _y, width) => {
        ;(boxes[r] as { x: number; width: number }[])[c] = { x, width }
        pending -= 1
        if (pending > 0) return
        const columns = GRID[0].map((_, column) => boxes.map((line) => line[column]))
        const aligned = columns.every((column) =>
          column.every(
            (box) =>
              box !== undefined &&
              Math.abs(box.x - (column[0]?.x ?? 0)) <= 1 &&
              Math.abs(box.width - (column[0]?.width ?? 0)) <= 1,
          ),
        )
        const shape = boxes
          .map((line) =>
            line
              .map((box) => `${Math.round(box?.x ?? -1)}+${Math.round(box?.width ?? -1)}`)
              .join(' '),
          )
          .join(' | ')
        console.info(`[hozo-census-layout] table ${aligned ? 'aligned' : 'misaligned'} ${shape}`)
      })
    })
  })
}

function focus(target: Target | null) {
  if (!target) return
  if (moveAccessibilityFocus) {
    void moveAccessibilityFocus(target)
    return
  }
  const tag = findNodeHandle(target)
  if (tag != null) AccessibilityInfo.setAccessibilityFocus(tag)
}

/** The lines the code steps jump to: the first, one far past the window, the last. */
const CODE_STEPS: Partial<Record<(typeof NAMES)[number], number>> = {
  'code-first': 1,
  'code-deep': 2500,
  'code-last': CODE_LINES.length,
}

export default function CensusWalk() {
  const refs = useRef<Record<string, Target | null>>({})
  const code = useRef<CodeBlockHandle>(null)
  const bind = (name: (typeof NAMES)[number]) => (node: Target | null) => {
    refs.current[name] = node
  }
  const grid = useRef<(Target | null)[][]>(GRID.map((row) => row.map(() => null)))
  const cell =
    (row: number, column: number, name?: (typeof NAMES)[number]) => (node: Target | null) => {
      ;(grid.current[row] as (Target | null)[])[column] = node
      if (name) refs.current[name] = node
    }

  const [price, setPrice] = useState('$8')
  useEffect(() => {
    const timer = setTimeout(() => setPrice('$9'), SETTLE_MS / 2)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    let cancelled = false
    const timers: ReturnType<typeof setTimeout>[] = []
    // Measured by then: the table hides itself until its columns are sized.
    timers.push(
      setTimeout(() => {
        if (!cancelled) reportTableLayout(grid.current)
      }, SETTLE_MS),
    )
    NAMES.forEach((name, index) => {
      timers.push(
        setTimeout(
          () => {
            if (cancelled) return
            console.info(`[hozo-census] ${name}`)
            const line = CODE_STEPS[name]
            if (line === undefined) focus(refs.current[name] ?? null)
            else code.current?.scrollToLine(line)
          },
          SETTLE_MS + index * STEP_MS,
        ),
      )
    })
    timers.push(
      setTimeout(
        () => {
          if (!cancelled) console.info('[hozo-census] done')
        },
        SETTLE_MS + NAMES.length * STEP_MS,
      ),
    )
    return () => {
      cancelled = true
      for (const timer of timers) clearTimeout(timer)
    }
  }, [])

  return (
    <View className="flex-1 gap-4 bg-white p-6 pt-16">
      {/* @ts-expect-error -- the compiler passes `ref` through to the host element; the props types do not list it. */}
      <Heading level={1} ref={bind('heading')} className="text-2xl font-bold">
        Census walk
      </Heading>
      {/* @ts-expect-error -- the compiler passes `ref` through to the host element; the props types do not list it. */}
      <Paragraph ref={bind('paragraph')}>Elements a person reads but does not operate.</Paragraph>
      {/* @ts-expect-error -- the compiler passes `ref` through to the host element; the props types do not list it. */}
      <Paragraph ref={bind('paragraph-link')}>
        Read <Link href="https://github.com/iray-tno/hozo">the source</Link> for more.
      </Paragraph>
      <Meter ref={bind('meter')} value={0.6} accessibilityLabel="Disk usage" />
      <Badge
        ref={bind('badge-count')}
        count={3}
        accessibilityLabel="3 unread messages"
        className="self-start rounded-full bg-red-600 px-2 text-white"
      />
      <Badge ref={bind('badge-word')} className="self-start rounded bg-slate-200 px-2">
        Draft
      </Badge>
      <Progress ref={bind('progress')} value={40} max={100} accessibilityLabel="Upload" />
      <Skeleton ref={bind('skeleton')} className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
      <Table className="border border-slate-300">
        <TableHeader>
          <TableRow>
            {GRID[0].map((label, column) => (
              <TableHead
                key={label}
                ref={cell(0, column, column === 2 ? 'table-column-header' : undefined)}
                className="px-2"
              >
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {GRID.slice(1).map((line, index) => (
            <TableRow key={line[0]}>
              <TableHead
                scope="row"
                ref={cell(index + 1, 0, index === 1 ? 'table-row-header' : undefined)}
                className="px-2"
              >
                {line[0]}
              </TableHead>
              <TableCell ref={cell(index + 1, 1)} className="px-2 text-right">
                {line[1]}
              </TableCell>
              <TableCell
                ref={cell(index + 1, 2, index === 1 ? 'table-cell' : undefined)}
                className="px-2 text-right"
              >
                {index === 0 ? price : line[2]}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Table scrollable accessibilityLabel="Orders">
        <TableHeader>
          <TableRow>
            <TableHead ref={bind('scroll-table-header')} className="px-2">
              Order
            </TableHead>
            <TableHead className="px-2">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="px-2">First</TableCell>
            <TableCell className="px-2">$8</TableCell>
          </TableRow>
          <TableRow>
            <TableCell className="px-2">Second</TableCell>
            <TableCell ref={bind('scroll-table-cell')} className="px-2">
              $12
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <CodeBlock ref={code} title="Census log" lines={CODE_LINES} maxHeight={120} />
    </View>
  )
}
