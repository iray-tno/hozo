// The drawing beside one commit. Shared by both platforms: `@hozo/svg` and
// `@hozo/primitives` have the two halves.
//
// It is laid out from the left in a right-to-left page too. The lanes are then
// at the row's right, and only their order is not mirrored.

import { View } from '@hozo/primitives'
import { Svg } from '@hozo/svg'
import type { ComponentType, ReactNode } from 'react'
import type { CommitGraphRow } from './layout.ts'
import { type CommitGraphLineShape, lanePath } from './path.ts'

/**
 * The colours the lanes take turns with. Those of `@hozo/charts`, for the
 * same reasons: each is 3:1 on white and on near-black, and the order keeps
 * neighbours apart for a reader with a colour-vision deficiency.
 */
export const DEFAULT_LANE_COLORS: readonly string[] = [
  '#2563eb', // blue
  '#d97706', // amber
  '#0891b2', // cyan
  '#e11d48', // rose
  '#9333ea', // purple
  '#16a34a', // green
]

/** How the lines and dots are drawn. Every one has a default. */
export interface CommitGraphLook {
  /** From one lane to the next, in logical pixels. 16 when not given. */
  laneWidth?: number
  /** The least height of a row, with the commit in the middle of it. 44 when not given. */
  rowHeight?: number
  /** How a line goes to another lane: `curve`, `elbow` or `angle`. `curve` when not given. */
  lineShape?: CommitGraphLineShape
  /** 2 when not given. */
  lineWidth?: number
  /** Of a commit's dot. 5 when not given. */
  nodeRadius?: number
  /** CSS colours the lanes take turns with. Give `layoutCommitGraph` as many as its `colorCount`. */
  laneColors?: readonly string[]
}

export interface CommitGraphLanesProps extends CommitGraphLook {
  /** One row of `layoutCommitGraph`. */
  row: CommitGraphRow
  /** From the same layout, so that every row is as wide. */
  laneCount: number
  /** Draws the commit as a ring: the one that is checked out. */
  head?: boolean
  /** Drawn in place of the dot, with its middle where the dot's is. */
  node?: ReactNode
  /** Only the lines that go on below the commit, for what is shown under its row. */
  below?: boolean
}

/** What holds the drawing and keeps it from a screen reader, which each platform says its own way. */
export interface HiddenBoxProps {
  width: number
  minHeight: number
  children: ReactNode
}

const FILL = { position: 'absolute', top: 0, left: 0 } as const

export function createCommitGraphLanes(HiddenBox: ComponentType<HiddenBoxProps>) {
  function CommitGraphLanes({
    row,
    laneCount,
    laneWidth = 16,
    rowHeight = 44,
    lineShape = 'curve',
    lineWidth = 2,
    nodeRadius = 5,
    laneColors,
    head = false,
    node,
    below = false,
  }: CommitGraphLanesProps) {
    const colors = laneColors?.length ? laneColors : DEFAULT_LANE_COLORS
    const colorOf = (color: number) => colors[color % colors.length]
    const x = (lane: number) => (lane + 0.5) * laneWidth
    const width = laneCount * laneWidth
    const commit = { x: x(row.lane), y: rowHeight / 2 }
    const ring = head && (node === undefined || node === null)
    const gap = ring ? nodeRadius : 0
    return (
      <HiddenBox width={width} minHeight={below ? 0 : rowHeight}>
        <Svg width={width} height="100%" style={FILL}>
          {row.segments.map(({ kind, lane, color }) => {
            const at = x(lane)
            const key = `${kind}-${lane}`
            const stroke = colorOf(color)
            const upright = (from: number) => (
              <Svg.Line
                key={`${key}-upright`}
                x1={at}
                x2={at}
                y1={from}
                y2="100%"
                stroke={stroke}
                strokeWidth={lineWidth}
              />
            )
            // What came in from above ended at the commit.
            if (below) return kind === 'in' ? null : upright(0)
            if (kind === 'pass') return upright(0)
            if (kind === 'out' && lane === row.lane) return upright(commit.y + gap)
            const edge = { x: at, y: kind === 'in' ? 0 : rowHeight }
            return [
              <Svg.Path
                key={key}
                d={lanePath({ shape: lineShape, commit, edge, gap })}
                fill="none"
                stroke={stroke}
                strokeWidth={lineWidth}
              />,
              kind === 'out' ? upright(rowHeight) : null,
            ]
          })}
          {below || (node !== undefined && node !== null) ? null : (
            <Svg.Circle
              cx={commit.x}
              cy={commit.y}
              r={ring ? nodeRadius - lineWidth / 2 : nodeRadius}
              fill={ring ? 'none' : colorOf(row.color)}
              stroke={ring ? colorOf(row.color) : 'none'}
              strokeWidth={lineWidth}
            />
          )}
        </Svg>
        {below || node === undefined || node === null ? null : (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: row.lane * laneWidth,
              width: laneWidth,
              height: rowHeight,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {node}
          </View>
        )}
      </HiddenBox>
    )
  }
  return CommitGraphLanes
}
