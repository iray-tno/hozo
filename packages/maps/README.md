# @hozo/maps

<!-- generated: package-stability -->
> **Experimental.** On Android, a control inside a marker does not receive taps yet. Anything may change in any release. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

> The Native half has run on an Android emulator with TalkBack and on an
> iOS simulator. Phone gestures and VoiceOver remain unverified
> ([#2637](https://github.com/iray-tno/hozo/issues/2637)).

Interactive MapLibre maps on Web and Native from one description. Web draws
with [`maplibre-gl`](https://github.com/maplibre/maplibre-gl-js), and Native
with [`@maplibre/maplibre-react-native`](https://github.com/maplibre/maplibre-react-native).
Both are optional peers: install the one your platform loads.

```tsx
import { Camera, GeoJSONSource, Layer, Map, Marker } from '@hozo/maps'
import 'maplibre-gl/dist/maplibre-gl.css' // Web: positions markers and controls

<Map
  mapStyle="https://tiles.openfreemap.org/styles/liberty"
  accessibilityLabel="Bike stations near the office"
  style={{ height: 320 }}
>
  <Camera initialViewState={{ center: [139.76, 35.68], zoom: 12 }} />
  <GeoJSONSource data={stations} onPress={(e) => select(e.features[0])}>
    <Layer type="circle" paint={{ 'circle-radius': 6, 'circle-color': '#2563eb' }} />
  </GeoJSONSource>
  <Marker
    lngLat={[139.767, 35.681]}
    anchor="bottom"
    accessibilityLabel="Office"
    onPress={openOffice}
  >
    <OfficePin />
  </Marker>
</Map>
```

The props follow `@maplibre/maplibre-react-native` 11, which follows
`maplibre-gl`. The one difference is that callbacks receive the payload
(`{ lngLat, point, features }`), not a React Native event around it.

## A list a screen reader can walk

A map is drawn on a GPU surface, so a screen reader cannot read what is on it.
`Map` therefore renders a list of what the app has named:

- each `Marker` with an `accessibilityLabel`;
- each feature of a `GeoJSONSource` that its `featureLabel` names.

Activating an entry does what a press does. For a marker, that is its
`onPress` with `{ id, lngLat }`. For a feature, it is the source's `onPress`
with that feature, at the point feature's coordinate or the middle of the
feature's bounding box. `accessibilityListLabel` names the list.

```tsx
<Map accessibilityLabel="Bike stations near the office" accessibilityListLabel="Stations">
  <GeoJSONSource
    data={stations}
    featureLabel={(station) => station.properties?.name}
    onPress={openStation}
  >
    <Layer id="stations" type="circle" />
  </GeoJSONSource>
</Map>
```

- **On Web**, the list is kept off screen until it holds keyboard focus. It is
  then shown over the map's corner.
- **On Native**, the list sits behind the map and takes no touches.
  Its entries appear in the accessibility tree on Android and iOS.
  In the [Android probe](https://github.com/iray-tno/hozo/blob/main/docs/measurements/maps-android.md#talkback-speech-and-list-activation),
  TalkBack announced both focused entries as buttons. A test driver activated
  each one and reached its `onPress`. The driver did not test swipe discovery.
- **On Android, put the action and label on `Marker`.** A tap reached
  `Marker.onPress`, not the map or the nested `Pressable`. The list exposed
  the marker's `accessibilityLabel` in the accessibility tree, but the pin
  itself was absent
  ([measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/maps-android.md)).
- **On iOS**, pressing a marker does not trigger the map's `onPress`.
  The marker button uses the child's `aria-label` or `accessibilityLabel`,
  falling back to the marker's `accessibilityLabel`. The map's own label
  appears once, separate from the marker button and the list entries
  ([measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/maps-ios.md)).

## Request rules

`requestTransforms` rewrites the URLs a map requests (style, tiles, glyphs
and sprites) and adds query parameters and headers to them.

```tsx
<Map
  accessibilityLabel="Delivery zones"
  mapStyle="https://tiles.example.com/style.json"
  requestTransforms={[
    { type: 'header', match: 'tiles\\.example\\.com', name: 'Authorization', value: `Bearer ${token}` },
  ]}
/>
```

- **Order.** URL rewrites apply in order, and each replaces every match.
  Query parameters come next, replacing a value already there. Headers come
  last.
- **`match`.** When given, `match` limits a rule to URLs where it is found.
- **Rules, not a function.** They are rules rather than maplibre-gl's
  `transformRequest` function because `@maplibre/maplibre-react-native`
  applies them in native code.
- **No JavaScript regex flags.** Patterns take no JavaScript flags (`/x/i`
  is refused). Write `(?i)` inline.
- **On Native the rules are app-wide.** The binding keeps one set of rules
  for the whole app, so while a map with rules is mounted, they apply to
  every map.

## Popups

`Popup` draws the app's own content at a point, such as the details of a
pressed station, and keeps it there as the map moves.

```tsx
{selected && (
  <Popup lngLat={selected.lngLat} offset={[0, -12]}>
    <StationCard station={selected} onClose={() => select(null)} />
  </Popup>
)}
```

- **The app draws the box.** It has no frame, tip or close button of its
  own. It closes when the app stops rendering it.
- **`anchor`** names the part of the content placed at `lngLat`. The
  default is `bottom`, above the point. `offset` then moves it, in pixels.
- **Use a popup for separate controls.** For example, use `Marker.onPress`
  to open a `Popup` and put a directions button inside it. Popup controls
  take taps and appear in the accessibility tree on both platforms.
  A press inside the popup does not also press the map.
- **On Web** it is a maplibre-gl `Marker` around your content, which moves
  with the map's own frames.
- **On Native** it is a view over the map. It is placed again from each
  camera event, so while the map moves it trails the map slightly.

## User location

`UserLocation` draws the device's position and reports it.

```tsx
<Map accessibilityLabel="Stations near you">
  <UserLocation
    accuracy
    accessibilityLabel="Your location"
    onUpdate={({ lngLat, accuracy }) => setHere(lngLat)}
  />
</Map>
```

- **Permission is the app's.** `UserLocation` does not ask for it. On Web
  the browser asks when the position is first read. On Native, ask with
  `PermissionsAndroid` or your permissions library before rendering it, and
  declare the platform's location permission. Without it, nothing is drawn.
- **`onUpdate`** gets `{ lngLat, accuracy, heading, timestamp }` on both
  platforms. `minDisplacement`, in metres, skips smaller moves.
- **`accuracy`** draws the accuracy circle. **`heading`** draws the
  heading indicator, on Native only.
- **`accessibilityLabel`** adds the position to the screen-reader list once
  it is known. `onPress` runs on a press of the dot or on the entry.
- **On Web** it reads `navigator.geolocation` and draws two circle layers,
  `hozo-user-location-accuracy` and `hozo-user-location-dot`. **On Native**
  it is the binding's `UserLocation`, fed by its `useCurrentPosition`.

## Web

- **Loading.** `maplibre-gl` is imported when the first `Map` mounts, so a
  screen without a map does not load it. Children render once the style has
  loaded. Importing a map adds about 4 KiB gzip at startup; maplibre-gl's
  300 KiB gzip arrives when the first `Map` mounts. Import
  `maplibre-gl.css` (10 KiB gzip) beside the screen with the map to defer
  it too ([measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/maps-web-bundle.md)).
- **Worker.** `maplibre-gl` runs a worker from a file beside its own module,
  which a bundler does not copy. `@hozo/vite` and `@hozo/next` (webpack,
  and Turbopack from Next 16.2) emit it and tell the map where it went.
  Without one of them, call `setWorkerUrl` from
  `maplibre-gl` yourself before the first map; otherwise the map draws its
  background and nothing from its sources.
- **Changes.** A `Layer`'s `paint`, `layout`, `filter` and zoom range change
  in place. A `GeoJSONSource`'s `data` goes through `setData`. A new
  `mapStyle` replaces the style, and every source, layer and image is added
  again.
- **Features.** A press or a query returns each feature once, even when
  maplibre-gl drew it in several tiles.
- **Accessibility.** `accessibilityLabel` is required. It becomes the label
  of the map's canvas, in place of maplibre-gl's "Map". Until the style has
  loaded, the map's box carries `aria-busy`, so an empty box reads as still
  loading rather than as nothing. A `Marker` is
  ordinary DOM, so a button inside it is reached by keyboard and named for a
  screen reader like any other. A press on it is the marker's own and does
  not also press the map.
- **Long press.** On Web this is `contextmenu`: a long press on touch, or a
  secondary click.

## Native

- **Install.** `npx expo install @maplibre/maplibre-react-native` (or add it
  to a bare React Native app), then rebuild the app: the binding is native
  code. Hozo itself ships none.
- **What it is.** Each component renders the binding's component of the same
  name with the same props. Callbacks get the payload rather than the
  `NativeSyntheticEvent`, and an icon given as `{ source }` reaches the
  binding as `{ source: { uri } }`.
- **Accessibility.** `accessibilityLabel` names the map view. Use
  `accessibilityListLabel` to name the separate list of places.
- **Style the engine ignores.** In development, a `Layer` with a property or
  expression MapLibre Native does not draw logs one warning per finding, from
  `findNativeStyleGaps` (below). `__DEV__ === false` silences it.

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
