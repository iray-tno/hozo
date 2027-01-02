// How a line between two lanes is drawn, as SVG path data.
//
// A row's lines never leave it: one that changes lane does so between the
// commit and the edge of its row, and is upright at the edge. So each row can be
// drawn alone, in a virtualized list too, and the next one always meets it.

/** `curve` bends, `elbow` turns a round corner beside the commit, `angle` is straight. */
export type CommitGraphLineShape = 'curve' | 'elbow' | 'angle'

export interface LanePathInput {
  shape: CommitGraphLineShape
  /** Where the line is beside the commit, and where the commit is. */
  commit: { x: number; y: number }
  /** Where it meets the edge of the row. */
  edge: { x: number; y: number }
  /** What the line leaves free around the commit, for one that is a ring. */
  gap?: number
}

export function lanePath({ shape, commit, edge, gap = 0 }: LanePathInput): string {
  const down = edge.y > commit.y ? 1 : -1
  const across = Math.sign(edge.x - commit.x)
  const start = commit.y + down * gap
  if (across === 0 || shape === 'angle') return `M${commit.x} ${start}L${edge.x} ${edge.y}`
  if (shape === 'elbow') {
    const radius = Math.min(Math.abs(edge.x - commit.x), Math.abs(edge.y - commit.y), 10)
    return [
      `M${commit.x + across * gap} ${commit.y}`,
      `H${edge.x - across * radius}`,
      `Q${edge.x} ${commit.y} ${edge.x} ${commit.y + down * radius}`,
      `V${edge.y}`,
    ].join('')
  }
  // Upright at both ends, so that it runs on into the next row without a corner.
  const bend = (edge.y - start) * 0.6
  return `M${commit.x} ${start}C${commit.x} ${start + bend} ${edge.x} ${edge.y - bend} ${edge.x} ${edge.y}`
}
