import { createCommitGraph } from './commit-graph.tsx'
import { RowButton } from './row-button.native.tsx'

export type { CommitGraphCommit, CommitGraphProps, CommitGraphRef } from './commit-graph.tsx'
export {
  CommitGraphLanes,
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

/** A list of commits with their branches and merges drawn beside them. */
export const CommitGraph = createCommitGraph(RowButton)
