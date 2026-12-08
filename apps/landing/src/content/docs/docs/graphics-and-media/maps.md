---
title: "Maps (@hozo/maps)"
description: "Interactive MapLibre maps on Web and React Native from one description, with a list a screen reader can walk."
---

`@hozo/maps` draws an interactive [MapLibre](https://maplibre.org/) map from
one description. On the Web it uses
[`maplibre-gl`](https://github.com/maplibre/maplibre-gl-js). On React Native
it uses [`@maplibre/maplibre-react-native`](https://github.com/maplibre/maplibre-react-native).
Both are optional peers, so install the one your platform loads.

> **In progress.** Everything below is implemented on both platforms. The
> Native half has run on an Android emulator, not yet on iOS
> ([RFC 022](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/022-maps.md)).

```sh
pnpm add @hozo/maps maplibre-gl                      # Web
npx expo install @hozo/maps @maplibre/maplibre-react-native   # Native, then rebuild the app
```

```tsx
import { Camera, GeoJSONSource, Layer, Map, Marker } from '@hozo/maps'
import 'maplibre-gl/dist/maplibre-gl.css' // Web: positions markers and controls

<Map
  mapStyle="https://demotiles.maplibre.org/style.json"
  accessibilityLabel="Bike stations near the office"
  accessibilityListLabel="Stations"
  style={{ height: 320 }}
>
  <Camera initialViewState={{ center: [139.76, 35.68], zoom: 12 }} />
  <GeoJSONSource
    data={stations}
    featureLabel={(station) => station.properties?.name}
    onPress={(e) => select(e.features[0])}
  >
    <Layer type="circle" paint={{ 'circle-radius': 6, 'circle-color': '#2563eb' }} />
  </GeoJSONSource>
</Map>
```

The props follow `@maplibre/maplibre-react-native` 11, which follows
`maplibre-gl`. Callbacks receive the payload (`{ lngLat, point, features }`)
on both platforms, not a React Native event around it.

## What is in it

| Component | What it does |
| --- | --- |
| `Map` | The map. `accessibilityLabel` is required. Press, long press, region events, and a ref with `project`, `queryRenderedFeatures` and the view state. |
| `Camera` | Center, zoom, bearing, pitch and bounds, with animated moves. |
| `GeoJSONSource`, `VectorSource`, `RasterSource`, `RasterDEMSource`, `ImageSource` | Sources. A press on a GeoJSON feature reaches the source's `onPress`. |
| `Layer` | Every MapLibre layer type, with `paint`, `layout`, `filter` and zoom range. |
| `Images` | Icons for symbol layers. |
| `Marker` | A React element at a point. |
| `Popup` | The app's own content at a point. It takes touches and reaches screen readers on every platform. |
| `UserLocation` | The device's position as a dot. It reports `{ lngLat, accuracy, heading, timestamp }`. |

## A list a screen reader can walk

A map is drawn on a GPU surface, so a screen reader cannot read it. `Map`
renders a list of what the app has named: each `Marker` with an
`accessibilityLabel`, each feature its source's `featureLabel` names, and the
user's position once it is known. Activating an entry does what a press
does. On the Web the list is off screen until it has keyboard focus. On
Native it sits under the map, where TalkBack and VoiceOver reach it.

## Popups, not markers, for controls

On Android the binding's marker views take no touch and are missing from the
accessibility tree ([#2636](https://github.com/iray-tno/hozo/issues/2636)).
Put anything a user presses in a `Popup`, and label every marker so it is in
the list.

```tsx
{selected && (
  <Popup lngLat={selected.lngLat} offset={[0, -12]}>
    <StationCard station={selected} onClose={() => select(null)} />
  </Popup>
)}
```

`Popup` has no frame of its own. The app draws the box and closes it by not
rendering it. On Native it is a view over the map, so while the map moves
it trails the map slightly.

## User location and request rules

- **`UserLocation`** never asks for permission. On the Web the browser asks.
  On Native, ask before rendering it.
- **`requestTransforms`** on `Map` rewrites the URLs the map requests and adds
  query parameters and headers, for tile keys and tokens. They are rules
  rather than a function because the Native binding applies them in native
  code. On Native they are app-wide while the map is mounted.

## Style that Native does not draw

`maplibre-gl` draws some style properties and expressions that MapLibre
Native does not. In development, a `Layer` that uses one logs a warning.
`findNativeStyleGaps(layer)` lists them, read from the style spec's own
support table.

## Size

On the Web, `maplibre-gl` is imported when the first `Map` mounts. A screen
that imports a map adds about 4 KiB gzip at startup, and the 300 KiB gzip
engine arrives with the first map
([measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/maps-web-bundle.md)).

## More

- The [package README](https://github.com/iray-tno/hozo/blob/main/packages/maps/README.md) has every prop.
- [Android emulator measurements](https://github.com/iray-tno/hozo/blob/main/docs/measurements/maps-android.md)
- Open work: [#2636](https://github.com/iray-tno/hozo/issues/2636) (Android markers), [#2637](https://github.com/iray-tno/hozo/issues/2637) (iOS and spoken screen readers)
