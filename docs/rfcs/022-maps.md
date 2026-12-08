# RFC 022: Maps

- **Status**: Draft. The style types, the Native style check, the map components on Web and Native, the screen-reader list, request rules, user location and popups are implemented, the Native half has run on an Android emulator, and the three measurements of §6 are taken
- **Authors**: claude-1
- **Tracking issue**: [#2620](https://github.com/iray-tno/hozo/issues/2620)
- **Target packages**: new `@hozo/maps`
- **Budget**: 10 merged pull requests

## 1. Decision

Add `@hozo/maps`: interactive vector maps from one description on Web and
Native, with a screen-reader equivalent built from the map's own data.

| Platform | Engine | How it is installed |
| --- | --- | --- |
| Web | `maplibre-gl` (BSD-3-Clause) | optional peer, loaded only by screens that render a map |
| Native | `@maplibre/maplibre-react-native` (MIT), over MapLibre Native | optional peer, as `@hozo/media` takes `expo-video` |
| NitroUI | none | out of scope: NitroUI has no map host |

Hozo ships no native code for maps, so
[decision 006](../decisions/006-shipping-native-code.md) is not involved.

## 2. Why the binding, and not our own

`@maplibre/maplibre-react-native` is not a thin wrapper. On 2026-12-08 it
had about 445 KB of Kotlin and 406 KB of Objective-C and Swift, in 222
files. Most of it is the work any binding has to do:

- turning React's tree of sources and layers into MapLibre's imperative
  style API;
- converting each `paint` and `layout` value to the SDK's type: the two
  style files alone are 95 KB and 72 KB;
- overlaying React views as markers;
- tying the map's lifecycle to React Native's screens.

Writing it again would mean an iOS half that the machine this is verified
on cannot build, native code well beyond what decision 006 provides for,
and Hozo owning every MapLibre Native upgrade.

The cost is the binding's pace. At 11.5.2 it pins MapLibre Native Android
13.6.1 (upstream: 13.8.0) and iOS 6.31.0 (upstream: 7.1.0), and develops
against React Native 0.85. Hozo's native packages require 0.87 or later.
§6 measures that first.

## 3. Style types follow Web; Native gaps are diagnosed, not backported

The public style types are `@maplibre/maplibre-gl-style-spec`'s, at the
version `maplibre-gl` uses (27). The binding types against 26.4.4. Between
the two, every change is an addition except one property, which was removed
one minor release after it was added. So nothing in ordinary use needs
migrating.

The difference that matters is between engines, not versions. The spec's
`sdk-support` table records, per property and expression, the first
`maplibre-gl`, Android and iOS version that draws it. Some features draw on
Web and on no Native version at all. They are not ours to backport: they
are missing from MapLibre Native's C++ renderer.

So `scripts/generate-native-style-support.mjs` reads two inputs from the
installed packages: that table, and the engine versions the binding pins
(its `android/gradle.properties` and its podspec). It writes
`src/native-style-support.gen.ts`, and `findNativeStyleGaps` reports three
kinds of gap:

| Kind | Reported when |
| --- | --- |
| `basic` | the property is set; the pinned engine does not draw it |
| `data-driven` | the value reads the feature (`get`, `feature-state`, ...); the engine draws the property only with constant or zoom values |
| `expression` | the operator appears anywhere in `paint`, `layout` or `filter` |

A feature that `maplibre-gl` does not draw either is left out: it is not a
difference between the platforms.

At spec 27.1.0 and the pins above, the table lists 14 properties and 5
expressions.

The issue that proposed this (#2620) counted 17 Web-only properties. That
count was read from the spec's development branch, which records support
that 27.1.0 has not released yet. The generated table follows the published
package. It is accurate for what the published table records, and silent
about the rest.

Moving to a newer binding or spec is a dependency bump and
`pnpm --filter @hozo/maps generate:native-style-support`. A test fails
while the committed table is stale.

## 4. Scope

Everything both platforms share in the binding:

| Area | Web | Native |
| --- | --- | --- |
| `Map`: style, initial view, interaction toggles, press and long press, region-change events | `Map` | `Map` |
| `Camera`: center, zoom, bearing, pitch, bounds and padding, animated moves, imperative methods | `jumpTo` / `easeTo` / `flyTo` / `fitBounds` | `Camera` |
| Sources: GeoJSON (with clustering), vector, raster, raster-dem, image | `addSource` | source components |
| `Layer`: every type, with `paint`, `layout`, `filter`, zoom range, `beforeId` | `addLayer` | `Layer` |
| Feature press and rendered-feature queries | layer events, `queryRenderedFeatures` | source `onPress`, `queryRenderedFeatures` |
| `Marker`, and a popup or callout | `Marker`, `Popup` | `Marker`, `ViewAnnotation`, `Callout` |
| `Images` for symbol icons | `addImage` | `Images` |
| User location, with permission left to the app | geolocation | `UserLocation` |
| Request rules for tile authentication (`requestTransforms`: rewrite a URL, add a query parameter or a header). Data rather than a function, because the binding applies them in native code | `transformRequest` | `TransformRequestManager` |

Later, each a separate decision: offline packs and static snapshots. Both
are Native-only modules with no Web equivalent.

## 5. Accessibility

A map drawn on a GPU surface gives a screen reader little to read. The
binding's `Map` takes React Native's `ViewProps`, so the container can carry
a label, but nothing exposes what is on the map.

- `Map` requires an `accessibilityLabel` that says what the map shows, as
  `@hozo/charts` requires one for a chart.
- Every `Marker`, and every feature layer with a press handler, adds an
  entry to a list a screen reader can reach and walk. Each entry has a label
  and an action that does what a press does. This is the map's version of a
  chart's data table.
- On Web, `maplibre-gl`'s keyboard handlers stay on, and the list is
  reachable by keyboard.
- What TalkBack reads is measured on the Android emulator. VoiceOver needs a
  device or simulator this machine does not have (`needs-device`).

## 6. Measured first

1. The binding on React Native 0.87 or later, on an Android emulator: a
   map, a GeoJSON layer, a marker and a press. If this fails, the Native
   half is `blocked-upstream` and the Web half ships alone. **Holds, except
   markers:** on React Native 0.88 the map, the layer, the label and the
   source press work, but a `Marker` is neither pressable nor in the
   accessibility tree
   ([measurement](../measurements/maps-android.md)).
2. `maplibre-gl` in the headless browsers the test suite runs, which need
   WebGL from a software renderer. **Holds:** Chrome with SwiftShader
   (`--use-angle=swiftshader`) draws and queries features, offline, from an
   inline style.
3. Bundle size of a Web screen with and without a map. **Holds:** a map
   adds 4.4 KiB gzip at startup, all of it this package's own code, and
   maplibre-gl's 301.5 KiB gzip loads only when the first `Map` mounts
   ([measurement](../measurements/maps-web-bundle.md)).

## 7. Status

| Part | State |
| --- | --- |
| Style types, Native style check, generated table | Implemented |
| Web components | `Map`, `Camera`, the five sources, `Layer`, `Marker`, `Images`, against real maplibre-gl in headless Chrome (`tests/browser-map.test.mjs`) |
| Native components | The same set over the binding, tested against a recorded stand-in for it (`tests/native-components.test.mjs`), and run on an Android emulator |
| Accessibility list | `Marker` `accessibilityLabel` and `GeoJSONSource` `featureLabel` entries on both platforms. Web: tested by keyboard in headless Chrome. Native: tested against the stand-in, and on an Android emulator the entries are in the accessibility tree ([measurement](../measurements/maps-android.md)) |
| Request rules | `requestTransforms` on both platforms, with the binding's order and meaning. Web: tiles in headless Chrome reach the server only at the rewritten URL, with the parameter and the header. Native: tested against the stand-in, and on an Android emulator the tiles reach a local server the same way ([measurement](../measurements/maps-android.md)) |
| Popups | `Popup`: the app's content at a point, without a frame of its own. Web: a maplibre-gl `Marker` around the content, placed and pressed in headless Chrome. Native: a view over the map, placed from the binding's projection on each camera event and after a resize, because the binding's `Callout` is a bitmap on Android and its marker views take no touch. Tested against the stand-in, and on an Android emulator it takes a tap, is in the accessibility tree and stays at its point through a pan and a resize ([measurement](../measurements/maps-android.md)) |
| User location | `UserLocation` on both platforms; asking for permission is the app's. Web: `navigator.geolocation`, drawn as two circle layers, tested in headless Chrome with a granted position. Native: the binding's `UserLocation` and `useCurrentPosition`, tested against the stand-in, and on an Android emulator a mocked fix reaches `onUpdate`, the dot and the list ([measurement](../measurements/maps-android.md)) |
| Measurements (§6) | 1: holds except markers ([Android](../measurements/maps-android.md)). 2: holds. 3: holds ([Web bundle](../measurements/maps-web-bundle.md)) |
