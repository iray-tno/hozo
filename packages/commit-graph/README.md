# @hozo/commit-graph

<!-- generated: package-stability -->
> **Experimental.** It is new, and has not been run on a phone or with a screen reader yet. Anything may change in any release. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

A commit history with its branches and merges drawn beside it, as Git clients do, for the Web and
React Native. It is drawn with [`@hozo/svg`](https://www.npmjs.com/package/@hozo/svg), and works
without the Hozo compiler and Tailwind CSS.

```sh
pnpm add @hozo/commit-graph
```

On React Native, add `react-native-svg` to the app too.

```tsx
import { CommitGraph } from '@hozo/commit-graph'

const commits = [
  { id: 'd4', parents: ['c3', 'b2'], subject: 'Merge feat/search', refs: [{ name: 'main', kind: 'head' }] },
  { id: 'c3', parents: ['a1'], subject: 'Fix the cart total', author: 'Jonas' },
  { id: 'b2', parents: ['a1'], subject: 'Add the search field', author: 'Amara' },
  { id: 'a1', parents: [], subject: 'Open the shop', author: 'Mei' },
]

export function History() {
  return <CommitGraph commits={commits} onSelectCommit={(commit) => console.log(commit?.id)} />
}
```

Commits are children before their parents, as `git log --topo-order` prints them.

## Make it yours

- `renderCommit`, `renderNode` and `renderDetails` draw the row's words, the commit in place of its
  dot, and what is under the selected row.
- `lineShape` (`curve`, `elbow`, `angle`), `laneWidth`, `rowHeight`, `lineWidth`, `nodeRadius` and
  `laneColors` change the lines.
- `layoutCommitGraph` and `CommitGraphLanes` are the two halves of the component: the lanes as data,
  and one row of them drawn. Use them for a virtualized list, since `CommitGraph` draws every commit.

See the [documentation](https://iray-tno.github.io/hozo/docs/graphics-and-media/commit-graph/).

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
