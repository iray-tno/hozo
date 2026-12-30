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
| A press at the projected marker coordinate | Only the map's `onPress` fired. This run did not verify where the tap landed relative to the drawn pin. See the pixel-based check below. |
| The marker's `Pressable` is in the accessibility tree | **Does not hold.** `uiautomator dump` lists the map view, its surface and the logo, and nothing for the pin or its label "Office pin" |

## What this decides

- The Native half is not `blocked-upstream`: the binding draws and reports
  presses on React Native 0.88, which it does not yet declare support for
  (it develops on 0.85).
- The accessibility list in RFC 022 §5 therefore carries every marker on
  Native, not only features: it is the only way a screen-reader user reaches
  one in this probe.

## Marker presses by screen pixel (#2636)

Run `maps-marker-android.yml` on GitHub Actions. Both jobs use the same
screen, MapLibre React Native 11.5.2 and a Pixel 6 emulator (API 36,
x86_64, swangle). The upstream app uses React Native 0.85.3, the Hozo Expo
probe 0.88.1. This compares the two apps, not a controlled change of just
the wrapper. The fixture has a solid background and one bottom-anchored
32 dp red marker, not the layers and controls of the full probe.

The driver finds the square in a screenshot before tapping its center,
the bottom boundary and then blank map. It checks that the square stays put.
In the [upstream baseline](https://github.com/iray-tno/hozo/actions/runs/49218183405)
the projected anchor was 127 px above the drawn bottom edge. A tap based
on that projection would have missed the pin entirely. This does not tell
us exactly where the original tap landed.

In the [paired run](https://github.com/iray-tno/hozo/actions/runs/49222609240)
both screenshots showed the same 84 px square. The projected anchor was
(839, 1041) in Hozo and (839, 913) upstream. The measured bottom edge
was (839, 1040) in both. The callbacks fired in this order:

| Tap (screen px) | Hozo, RN 0.88.1 | Upstream, RN 0.85.3 |
| --- | --- | --- |
| Center (839, 998) | Marker | Pressable → Marker → Map |
| Bottom edge (839, 1040) | Marker | Pressable → Marker → Map |
| Blank map (839, 1208) | Map | Map |

Neither UIAutomator tree exposed the child's “Office pin” label. Hozo
exposed “Office map” and the separate “Office” list entry. For a single
action, set `onPress` and `accessibilityLabel` on `Marker`. Put independent
controls in a `Popup`.

In the [same RN 0.88.1 app](https://github.com/iray-tno/hozo/actions/runs/49232077553),
the raw binding delivered Marker → Map at the center. Stopping propagation
gave Marker alone, just like Hozo. Neither delivered the child press or
exposed its name. The same button in a Popup received the press and had a name.

In a [diagnostic build only](https://github.com/iray-tno/hozo/actions/runs/49232425054/attempts/2),
sizing the binding's zero-sized host to the marker restored the child's
name and press in all three Marker cases. But **only the child fired**:
this is not a fix that preserves Marker activation. The tap at y=1041 was
at the exclusive bottom of the button's [957, 1041) bounds, not proof of
a miss inside it. Neither experiment measured TalkBack speech.

The driver now also taps two pixels inside the bottom boundary and compares
a plain View, a disabled Pressable and a View with `pointerEvents="none"`
under the same Hozo Marker. The plain Views intentionally have no child
label. Check whether the Marker still fires once without a map press.

The job checks the blank-map control and pin position, not which marker
callbacks fired. Compare `observations.json`, the screenshots and the XML
in `android-marker-hozo` and `android-marker-upstream` before interpreting a run.

## The screen-reader list (RFC 022 §5)

Measured on the same emulator with a debug build of the probe. Its square
is named by `featureLabel` and its marker by `accessibilityLabel`.
`uiautomator dump` reads the tree:

| How the list is hidden | In the accessibility tree |
| --- | --- |
| `opacity: 0`, over the map | **No.** Android leaves a view drawn at alpha 0 out of the tree |
| Drawn under the map (`zIndex: -1`), which covers it | **Yes.** A list named "Places on the probe map", holding buttons "Square" and "Office". Nothing is visible on screen |

`@hozo/maps` draws the list under the map.

The original view hierarchy (`dumpsys activity top`) shows an 84×84
marker inside a 0×0 wrapper. That does not prove a touch miss. The same
dimensions occur in the upstream baseline where the center tap reached
both the child and the marker. The binding's `findMarkerAtPoint` uses
`getContentSize()`, which reads the child dimensions.

### TalkBack speech and list activation

In the [Android run for #3195](https://github.com/iray-tno/hozo/actions/runs/52616338827/job/162819228735)
(`fd367f5e4`), TalkBack 16.0.0.738667889 sent both entry names and their
button roles to the logging speech engine. The driver confirmed each focused
entry was enabled, then issued Android's `ACTION_CLICK` on that entry.
Both clicks returned true **and** reached the corresponding app callback.

| List entry, in test order | TalkBack utterances for the entry, in order | App log after click |
| --- | --- | --- |
| Marker | “Office” → “Button, In list Places on the probe map” → “Double-tap to activate” | `HOZO_MAPS marker press office` |
| GeoJSON feature | “Square” → “Button” → “Double-tap to activate” | `HOZO_MAPS source press Square` |

To repeat, run `native-maps.yml` and inspect the `maps-talkback` artifact:
`version.txt`, `Office-focus.log`, `Office-click.log` and the corresponding
`Square` logs. The [driver script](../../examples/maps-native-probe/scripts/android-talkback.sh)
runs on a fresh API 36 x86_64 emulator with a release APK. This build omits
the HTTP raster fixture; it does not test request transforms.

The driver requested focus by name, so the order above is not a traversal
result. The engine logged text rather than playing audio. This tests the list
entry, not a tap on the pin. Whether a person can find the entries by swiping
and activate them by double-tapping, and what VoiceOver says on an iPhone,
remain [phone checks for #2637](https://github.com/iray-tno/hozo/issues/2637#issuecomment-7697022293).

## Request rules and user location

Measured on the same emulator with the debug build. The probe adds a raster
source whose tiles ask for `http://10.0.2.2:8787/raw/{z}/{x}/{y}.png`, and a
`UserLocation`. A local server on the host answers 404 under `/raw/`, a PNG
under `/tiles/`, and logs each request's URL and header.

The probe's rules rewrite `/raw/` to `/tiles/`, add `key=abc` and add the
header `X-Hozo-Probe: yes`.

| Check | Result |
| --- | --- |
| Tiles are requested at the rewritten URL, with the parameter | Holds: 9 requests, all `/tiles/z/x/y.png?key=abc`, none under `/raw/` |
| The header reaches the server | Holds, on every request |
| A position reaches `UserLocation`'s `onUpdate` as `{ lngLat, accuracy, timestamp }` | Holds |
| The binding draws its dot at that position | Holds |
| The list gains the "Your location" entry once a position is known | Holds: `uiautomator dump` lists it after "Square" and "Office" |

Two things about the emulator, for whoever repeats this:

- **`adb emu geo fix` does not reach the app.** The binding asks the
  platform's `fused` provider at balanced power. Google Play services
  answers that without starting GPS, and `geo fix` feeds only GPS. A mock
  `fused` provider does reach the app:

  ```sh
  adb shell appops set com.android.shell android:mock_location allow
  adb shell cmd location providers add-test-provider fused
  adb shell cmd location providers set-test-provider-enabled fused true
  adb shell cmd location providers set-test-provider-location fused --location 10,10 --accuracy 5
  ```

- **A less accurate fix was dropped.** Within a minute of a fix at 50 m,
  fixes elsewhere at 300 km and 800 km accuracy did not reach the app; the
  previous position was sent again instead. A fix at 5 m moved it. Mocked
  positions therefore need an accuracy at least as good as the last one.
  Whether this lapses with time was not measured.

## Popups

Measured on the same emulator with the debug build. The probe draws a
`Popup` above the square's top edge, 8 dp up, holding a `Pressable` named
"Open square".

| Check | Result |
| --- | --- |
| The popup's button is in the accessibility tree | Holds: `uiautomator dump` lists the button "Open square" |
| A tap on it reaches its `onPress`, and not the map's | Holds |
| It sits at its point when the map loads | Holds: its bottom is 20 px (8 dp) above the square's top edge |
| It stays there after a pan | Holds: the gap is 21 px after the camera settles, and it is centred on the square |
| It stays there after the map is resized | Holds, after a fix. The probe's log grows by a line on each event, which shortens the map. Projected on React Native's layout event, the popup landed at the square's edge, half the change away, because the native map had not yet taken its new size. It now projects again a frame later |

The binding's `project` throws in native code (`mapLibreMap!!`) when it is
called before the map has loaded, and a debug build shows that as a red
screen. A popup is therefore not projected until `onDidFinishLoadingMap`.

Not measured on Android: how far the popup trails the map during a pan or a
fling. It moves on each `onRegionIsChanging` event, a projection behind the
map's own frame. On an iOS simulator that is
[one frame](maps-ios.md#a-popup-while-the-map-moves).

## A still map that stays covered (#3215)

MapLibre's Android `MapView` lies under a flat colour, markers included, until
the third frame it draws after its style has loaded. It draws only when
something changes. The app below has an inline style with one background layer,
so nothing is left to fetch. It mounts a new map each time, and a screenshot is
read two seconds after `onDidFinishLoadingMap`. A covered map is read again more
than five seconds later. In the "busy" rows four loops keep the emulator's
processors occupied.

| Map | Mounts | Fewest frames after the style loaded | Covered, both times |
| --- | --- | --- | --- |
| The binding's own `Map` | 60 | 2 | 2 |
| The binding's own `Map`, busy | 20 | 2 | 1 |
| `@hozo/maps`' `Map`, empty or with one marker, before the fix, half of them busy | 80 | 2 | 1 |
| The same, with the fix | 120 | 6 | 0 |
| The same, with the fix, busy | 40 | 6 | 0 |

Every covered map had drawn exactly two frames.

`Map` now replaces an invisible background layer after each frame, once it has
loaded, until three more have been drawn, and then removes it. Runs:
[before](https://github.com/iray-tno/hozo/actions/runs/52682443368),
[with the fix](https://github.com/iray-tno/hozo/actions/runs/52684716414).
