# @hozo/maps

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.14.0

## 0.13.0

### Patch Changes

- [#3217](https://github.com/iray-tno/hozo/pull/3217) [`26274ec`](https://github.com/iray-tno/hozo/commit/26274ecb12db5dadafb37e6344344bf9a3e46c0b) Thanks [@iray-tno](https://github.com/iray-tno)! - Android: a `Map` with nothing left to fetch, such as one with an inline style, no longer sometimes stays blank until it is moved. MapLibre keeps its view under a flat colour, markers included, until the third frame after the style has loaded, and a still map can stop at two. `Map` now makes it draw the rest.
- Updated dependencies [[`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131)]:
  - @hozo/engine@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies [[`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b)]:
  - @hozo/engine@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.10.1

## 0.10.0

### Patch Changes

- [#2813](https://github.com/iray-tno/hozo/pull/2813) [`fd1c9c2`](https://github.com/iray-tno/hozo/commit/fd1c9c23595a7426f3c1056ac1a27da84e492f60) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, the entries of a map's list are at least 24 by 24 pixels. They could be 20 pixels high, below the minimum target size of WCAG 2.2, in an app that resets button padding.
- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [[`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/engine@0.9.0

## 0.8.0

### Minor Changes

- [#2621](https://github.com/iray-tno/hozo/pull/2621) [`14687ea`](https://github.com/iray-tno/hozo/commit/14687eafbbf346b1a91abfaffa17d8a4a221c844) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a list a screen reader can walk. A `Marker` with `accessibilityLabel`, and each feature a `GeoJSONSource`'s `featureLabel` names, get an entry, and activating an entry does what a press does. On Android it is the only way a screen reader reaches a marker.

- [#2621](https://github.com/iray-tno/hozo/pull/2621) [`3ba9b01`](https://github.com/iray-tno/hozo/commit/3ba9b01abde296ad3061061ef55d6b4d89cc82e6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the Native map components over `@maplibre/maplibre-react-native` 11, with the same names and props as the Web ones. Callbacks receive the payload, not a `NativeSyntheticEvent`, and a `Layer` warns once in development about style MapLibre Native does not draw.

- [#2630](https://github.com/iray-tno/hozo/pull/2630) [`61d6829`](https://github.com/iray-tno/hozo/commit/61d6829d7bde8c24fdab42b76463e9a86cf6f3a2) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Popup`: the app's own content at a point on the map, kept there as the map moves. Unlike a `Marker` on Android, it takes touches and is reached by a screen reader on both platforms.

- [#2630](https://github.com/iray-tno/hozo/pull/2630) [`415221a`](https://github.com/iray-tno/hozo/commit/415221a05c362177d5d198013f6d64b5e4363123) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `requestTransforms` to `Map`: rules that rewrite the URLs a map requests and add query parameters and headers, applied in the same order and with the same meaning on Web and Native.

- [#2621](https://github.com/iray-tno/hozo/pull/2621) [`97684eb`](https://github.com/iray-tno/hozo/commit/97684ebdacf7882ca0e7fa451c790b7dcc29fa35) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `@hozo/maps` (RFC 022): MapLibre's style types for Web and Native, and `findNativeStyleGaps`, which reports what in a layer the pinned MapLibre Native does not draw, read from the style spec's own support table. The map components follow.

- [#2630](https://github.com/iray-tno/hozo/pull/2630) [`9769d44`](https://github.com/iray-tno/hozo/commit/9769d444fcf84282d20fe3f8dc77b84ae3057a8d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `UserLocation`: the device's position, drawn as a dot with an optional accuracy circle, reported to `onUpdate` in one shape on Web and Native, and listed for screen readers when it has an `accessibilityLabel`. Asking for location permission stays with the app.

- [#2621](https://github.com/iray-tno/hozo/pull/2621) [`5260597`](https://github.com/iray-tno/hozo/commit/5260597c0c86b513bf5e32ab972d84d06c873e6a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the Web map components: `Map`, `Camera`, `GeoJSONSource`, `VectorSource`, `RasterSource`, `RasterDEMSource`, `ImageSource`, `Layer`, `Marker` and `Images`, over `maplibre-gl`, with the props of `@maplibre/maplibre-react-native` 11. `Map` requires an `accessibilityLabel`, which labels the map's canvas.

### Patch Changes

- [#2672](https://github.com/iray-tno/hozo/pull/2672) [`c42af57`](https://github.com/iray-tno/hozo/commit/c42af57d30ff3864aa906f89668669f10b59015f) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a `Map` marks its box `aria-busy` until the style has loaded. Before then it has no labelled canvas and no list of what is on it, and a screen reader found an empty box with nothing to say it was still loading.

- [#2747](https://github.com/iray-tno/hozo/pull/2747) [`7d83455`](https://github.com/iray-tno/hozo/commit/7d8345559d14af402ec4ded9151abaa91a306800) Thanks [@iray-tno](https://github.com/iray-tno)! - Expose the map description on iOS separately from pins and the screen-reader list.

- [#2744](https://github.com/iray-tno/hozo/pull/2744) [`f94d652`](https://github.com/iray-tno/hozo/commit/f94d6527bb7b3ba622340cb640d6e8551ec32c33) Thanks [@iray-tno](https://github.com/iray-tno)! - Name the iOS marker annotation from its child's accessibility label, falling back to the marker's screen-reader list label.

- [#2771](https://github.com/iray-tno/hozo/pull/2771) [`d1a2fff`](https://github.com/iray-tno/hozo/commit/d1a2fff02dac8186aa5064722ef055bd22073d46) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, a `Popup` keeps following the map when projections are answered after the next camera event. It dropped each late answer, so where every answer was late it would have stood still until the map stopped.

- [#2711](https://github.com/iray-tno/hozo/pull/2711) [`2460327`](https://github.com/iray-tno/hozo/commit/2460327ee3c6d6456c1ee54073f3333ccf7de97b) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep MapLibre's default attribution control on Web unless the map explicitly passes `attribution={false}`, so tile-provider credits are shown.

- [#2662](https://github.com/iray-tno/hozo/pull/2662) [`4114e90`](https://github.com/iray-tno/hozo/commit/4114e9075d3a501387466609f93e7d04f0918b28) Thanks [@iray-tno](https://github.com/iray-tno)! - A bundled `@hozo/maps` map draws its sources again. `maplibre-gl` loads its worker from a file beside its own module, which a bundler does not copy, so a Vite build drew only the map's background. `@hozo/vite` now emits the worker file and hands its URL to `@hozo/maps`, in a build and on the dev server; an app that called `setWorkerUrl` itself keeps its own URL.

- [#2744](https://github.com/iray-tno/hozo/pull/2744) [`8c6bd10`](https://github.com/iray-tno/hozo/commit/8c6bd10fa12f4e48d0db50749d816c3ed44994b5) Thanks [@iray-tno](https://github.com/iray-tno)! - Stop a Native marker press from also triggering the map's onPress, matching Web.
- Updated dependencies [[`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d)]:
  - @hozo/engine@0.8.0
