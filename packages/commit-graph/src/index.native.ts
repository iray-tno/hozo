import { createCommitGraph } from './commit-graph.tsx'
import { HiddenBox } from './hidden-box.native.tsx'
import { createCommitGraphLanes } from './lanes.tsx'
import { RowButton } from './row-button.native.tsx'

export type { CommitGraphCommit, CommitGraphProps, CommitGraphRef } from './commit-graph.tsx'
export {
  type CommitGraphLanesProps,
  type CommitGraphLook,
  DEFAULT_LANE_COLORS,
} from './lanes.tsx'
export {
  type CommitGraphLayout,
  type CommitGraphLayoutOptions,
  type CommitGraphNode,
  type CommitGraphRow,
  type CommitGraphSegment,
  layoutCommitGraph,
} from './layout.ts'
export { type CommitGraphLineShape, type LanePathInput, lanePath } from './path.ts'

/**
 * The lines and the dot of one row, for a list of your own. Put it at the start
 * of each row and leave no space between the rows.
 *
 * A row can be taller than `rowHeight`. The commit stays where it is, and the
 * lines go on to the row's end.
 */
export const CommitGraphLanes = createCommitGraphLanes(HiddenBox)

/** A list of commits with their branches and merges drawn beside them. */
export const CommitGraph = createCommitGraph(RowButton, CommitGraphLanes)
