# @hozo/maps on an Android emulator (RFC 022 §6, measurement 1)

What RFC 022 (#2620) asks first: does `@hozo/maps`, over
`@maplibre/maplibre-react-native` 11.5.2, draw a map, a GeoJSON layer and a
marker on React Native 0.88, and do presses reach the app?

## Environment and reproduction

- `examples/maps-native-probe`: React Native 0.88.1, Expo 58, new
  architecture, release build, `x86_64` only. Its style is inline (a
  background layer, no tiles, no text), so the run needs no network.
- Emulator: AVD on Android 16 (API 36), x86_64, `-gpu swiftshader_indirect`.
- The binding pins MapLibre Native Android 13.6.1.
- Events are logged with a `HOZO_MAPS` prefix and shown on screen:
  `adb logcat -s ReactNativeJS`.

On Windows the probe does not build inside this repository. The binding's
codegen output, under pnpm's `node_modules/.pnpm/...` path, is 266
characters long. The bundled ninja 1.10.2 cannot stat a path over 260
characters, and long paths are off on this machine. A drive letter from
`subst` does not shorten it, because autolinking resolves the real path.
The run below copies the probe to a short path outside the repository,
installs `@hozo/maps` from `pnpm pack` with a flat `node_modules`, and runs
`expo prebuild` and `gradlew assembleRelease`. Linux and macOS are not
affected.

## Results

| Check | Result |
| --- | --- |
| The map draws, with the GeoJSON fill layer and the marker's React view | Holds |
| `onDidFinishLoadingMap` and `onRegionDidChange` reach the app as payloads (`user false` for the initial camera) | Holds |
| `accessibilityLabel` reaches the native map view | Holds: the `FrameLayout` carries it as its content description |
| A press on the polygon reaches the source's `onPress` with the feature | Holds, with the feature **four times**, once per tile. Fixed on #2627: the Native half now keeps one entry per feature, as the Web half does |
| A press on the polygon also reaches the map's `onPress` | Holds, as on Web |
| A press on the marker reaches the `Marker`'s `onPress`, or the `Pressable` inside it | **Does not hold.** The tap reaches only the map's `onPress`, at the pin's coordinate |
| The marker's `Pressable` is in the accessibility tree | **Does not hold.** `uiautomator dump` lists the map view, its surface and the logo, and nothing for the pin or its label "Office pin" |

## What this decides

- The Native half is not `blocked-upstream`: the binding draws and reports
  presses on React Native 0.88, which it does not yet declare support for
  (it develops on 0.85).
- A `Marker` is not reachable on Android, either by touch or by a screen
  reader. The binding hit-tests markers itself in `onMapClick`, from each
  marker's position and size, and that test did not find this one. The
  marker's view is moved into the map view outside React Native's tree,
  and Android's accessibility tree does not show it.
- The accessibility list in RFC 022 §5 therefore carries every marker on
  Native, not only features: it is the only way a screen-reader user reaches
  one. The touch failure is to be reproduced on the binding's own example
  app before an upstream report.

## The screen-reader list (RFC 022 §5)

Measured on the same emulator with a debug build of the probe. Its square
is named by `featureLabel` and its marker by `accessibilityLabel`.
`uiautomator dump` reads the tree:

| How the list is hidden | In the accessibility tree |
| --- | --- |
| `opacity: 0`, over the map | **No.** Android leaves a view drawn at alpha 0 out of the tree |
| Drawn under the map (`zIndex: -1`), which covers it | **Yes.** A list named "Places on the probe map", holding buttons "Square" and "Office". Nothing is visible on screen |

`@hozo/maps` draws the list under the map.

The view hierarchy (`dumpsys activity top`) also shows why the marker is
missed:

- The binding's wrapper around the marker's view is laid out at 0×0.
- The marker's view, 84×84, draws outside it.
- So neither the touch hit test nor the accessibility tree reaches the
  marker.

Not measured here: TalkBack's own speech and its activation of an entry.
`adb input` gestures do not reach TalkBack's gesture detector, so this needs
a person, or a TalkBack test harness. Activation is covered by
`tests/native-components.test.mjs`, which calls each entry's
`onAccessibilityAction`.
