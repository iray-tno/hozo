/**
 * Pure lane layout for `CommitGraph`.
 *
 * One pass from the newest commit down, and each row depends only on the rows
 * above it. A page of older commits added at the end therefore moves nothing
 * that is already on the screen.
 */

/** The part of a commit its place in the graph is decided by. */
export interface CommitGraphNode {
  /** Unique: the commit's hash. */
  id: string
  /** The ids of its parents. The first is the branch it was committed on. */
  parents: readonly string[]
}

export interface CommitGraphSegment {
  /**
   * `pass` goes by the commit from top to bottom. `in` comes from the row above
   * and ends at the commit. `out` starts at the commit and goes on below.
   */
  kind: 'pass' | 'in' | 'out'
  /** The lane it is in at the edge of the row. At the commit, it is in the commit's lane. */
  lane: number
  /** Which of the lane colours, from 0. */
  color: number
}

export interface CommitGraphRow<Commit extends CommitGraphNode = CommitGraphNode> {
  commit: Commit
  /** The lane the commit is in, from 0. */
  lane: number
  /** Which of the lane colours the commit has, from 0. */
  color: number
  /** In the order to draw them, so that a nearer line is over a farther one. */
  segments: CommitGraphSegment[]
}

export interface CommitGraphLayout<Commit extends CommitGraphNode = CommitGraphNode> {
  rows: CommitGraphRow<Commit>[]
  /** How many lanes the widest row needs. */
  laneCount: number
}

export interface CommitGraphLayoutOptions {
  /** How many colours the lanes take turns with. 6 when not given, as `DEFAULT_LANE_COLORS` has. */
  colorCount?: number
}

interface Lane {
  /** The commit this lane goes down to. */
  target: string
  color: number
}

/**
 * Gives every commit a lane, and every row the lines that cross it.
 *
 * Commits are children first, as `git log --topo-order` and `--date-order`
 * print them. A parent that is not in the list is taken to be further down, and
 * its line goes on to the end. A line cannot go back up, so a parent listed
 * above its child gets none. An id that is there twice is drawn once.
 */
export function layoutCommitGraph<Commit extends CommitGraphNode>(
  commits: readonly Commit[],
  { colorCount = 6 }: CommitGraphLayoutOptions = {},
): CommitGraphLayout<Commit> {
  const colors = Number.isFinite(colorCount) ? Math.max(1, Math.floor(colorCount)) : 6
  const lanes: (Lane | null)[] = []
  const seen = new Set<string>()
  const rows: CommitGraphRow<Commit>[] = []
  let laneCount = 0
  let turn = 0

  // The next colour no line on the screen here has, or just the next one when
  // there are more lines than colours.
  const nextColor = () => {
    const used = new Set(lanes.map((lane) => lane?.color))
    for (let step = 0; step < colors; step++) {
      const color = (turn + step) % colors
      if (used.has(color)) continue
      turn = color + 1
      return color
    }
    return turn++ % colors
  }

  for (const commit of commits) {
    if (seen.has(commit.id)) continue
    seen.add(commit.id)

    const segments: CommitGraphSegment[] = []
    // Lanes in use above this row. One that ends here is not given to another
    // parent in the same row, or the two would look like one line.
    const taken = new Set<number>()
    let own = -1
    lanes.forEach((lane, at) => {
      if (!lane) return
      taken.add(at)
      const ends = lane.target === commit.id
      if (ends && own === -1) own = at
      segments.push({ kind: ends ? 'in' : 'pass', lane: at, color: lane.color })
    })

    const free = () => {
      let at = 0
      while (taken.has(at)) at++
      taken.add(at)
      return at
    }
    const lane = own === -1 ? free() : own
    const color = lanes[own]?.color ?? nextColor()
    for (const segment of segments) if (segment.kind === 'in') lanes[segment.lane] = null

    let first = true
    for (const parent of new Set(commit.parents)) {
      if (seen.has(parent)) continue
      // The first parent keeps the lane even when another lane goes to the same
      // commit: the two meet there, which is where the branch was made.
      const joined = first ? -1 : lanes.findIndex((each) => each?.target === parent)
      const at = first ? lane : joined === -1 ? free() : joined
      const lineColor = first ? color : (lanes[joined]?.color ?? nextColor())
      lanes[at] = { target: parent, color: lineColor }
      segments.push({ kind: 'out', lane: at, color: lineColor })
      first = false
    }

    const distance = (segment: CommitGraphSegment) =>
      segment.kind === 'pass' ? Number.POSITIVE_INFINITY : Math.abs(segment.lane - lane)
    segments.sort((a, b) => {
      const [farA, farB] = [distance(a), distance(b)]
      return farA === farB ? 0 : farB - farA
    })
    laneCount = Math.max(laneCount, lane + 1, ...segments.map((segment) => segment.lane + 1))
    while (lanes.length > 0 && !lanes.at(-1)) lanes.pop()
    rows.push({ commit, lane, color, segments })
  }

  return { rows, laneCount }
}
