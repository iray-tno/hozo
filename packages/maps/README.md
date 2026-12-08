# @hozo/maps

> **In progress (RFC 022, #2620).** This release has the style types and the
> Native style check only. The map components come in the next releases.

Interactive MapLibre maps on Web and Native from one description. Web draws
with [`maplibre-gl`](https://github.com/maplibre/maplibre-gl-js), and Native
with [`@maplibre/maplibre-react-native`](https://github.com/maplibre/maplibre-react-native).
Both are optional peers: install the one your platform loads.

## One style vocabulary, and what Native does not draw of it

Sources, layers, `paint`, `layout`, filters and expressions use MapLibre's
own types (`LayerSpecification`, `ExpressionSpecification`, ...), at the
style spec version `maplibre-gl` uses.

MapLibre Native does not draw everything `maplibre-gl` does.
`findNativeStyleGaps` lists what in a layer the Native engine ignores. It
reads the style spec's own `sdk-support` table, at the engine versions
`@maplibre/maplibre-react-native` pins:

```ts
import { describeNativeStyleGap, findNativeStyleGaps } from '@hozo/maps'

const layer = {
  id: 'labels',
  type: 'symbol',
  layout: { 'text-field': ['get', 'name'], 'text-overlap': 'always' },
} as const

for (const gap of findNativeStyleGaps(layer)) {
  console.warn(describeNativeStyleGap(layer.id, gap))
}
// Layer "labels": `text-overlap` draws on Web but not on MapLibre Native
// Android 13.6.1 (https://github.com/maplibre/maplibre-native/issues/251)
// and MapLibre Native iOS 6.31.0 (...), so the Native map ignores it.
```

It reports three kinds of gap:

- **A property Native does not draw at all.**
- **A property Native draws, but not from feature data.** This is reported
  only when the value reads the feature (`get`, `feature-state`, ...).
  Zoom alone is not feature data.
- **An expression Native does not evaluate.** This is reported wherever the
  expression appears, the layer's `filter` included.

The table is only as complete as the spec's `sdk-support` entries. A feature
the table does not record is not reported. `nativeStyleSupport` exposes the
table and the versions it was read at.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
