# @hozo/maps on an iOS simulator

The checks of [`maps-android.md`](maps-android.md), repeated on iOS for
#2637: does `@hozo/maps`, over `@maplibre/maplibre-react-native` 11.5.2, draw
a map, and do presses, markers, popups, positions and request rules work?

## Environment and reproduction

- `examples/maps-native-probe`: React Native 0.88.1, Expo 58, release build.
- iPhone 17 simulator on GitHub's `macos-26` runner. The binding pins MapLibre
  Native iOS 6.31.0.
- `.github/workflows/native-maps.yml` builds the probe and runs
  `scripts/ios-probe.mjs`, which taps through `idb` and reads the probe's log
  and the accessibility tree. It runs on a change to the Native half or the
  probe, and requires every check to pass.
- First run: [49107692404](https://github.com/iray-tno/hozo/actions/runs/49107692404).
  Its `hozo-maps-ios` artifact has the screenshots and trees, for 30 days.

## Results

| Check | Result |
| --- | --- |
| The map draws, with the raster and fill layers, the marker's React view, the popup and the position dot | Holds (screenshot) |
| `onDidFinishLoadingMap` and `onRegionDidChange` reach the app; a pan is reported as the user's | Holds |
| A press on the polygon reaches the source's `onPress`, with the feature once, and the map's | Holds |
| A press on the empty map reaches only the map's `onPress`, at the place pressed | Holds |
| A press on the marker reaches the `Pressable` inside it and the `Marker`'s `onPress` | Holds. Both taps logged `pin pressable` and then `marker press office` once each |
| A press on the marker does not reach the map's `onPress` | Holds on both presses after #2744 ([run](https://github.com/iray-tno/hozo/actions/runs/49130409707)) |
| A press on the popup's button reaches it, and not the map | Holds |
| The popup sits at its point after a resize, and after a pan | Holds: 7.7 pt above it for an 8 pt offset, with the point rounded to 1 pt |
| A changed position reaches `UserLocation`'s `onUpdate` | Holds: `simctl location set 5,15` arrives as `15.00,5.00` |
| Tiles are requested at the rewritten URL, with the parameter and the header | Holds: 13 of 13 requests |

## The accessibility tree

The [simulator run for #2747](https://github.com/iray-tno/hozo/actions/runs/49182828730)
read the tree with `idb ui describe-all`.

| Check | Result |
| --- | --- |
| The list's entries: "Square", "Office" and "Your location" | Holds. They are in the tree although the map covers them |
| The popup's button "Open square" | Holds |
| The map's `accessibilityLabel` | Holds. The label appears exactly once, separate from the list |
| The annotation button, "Office pin" | Holds. The button carries the pin label. This does not establish that its nested `Pressable` is separately reachable |
| Every element has a label | Holds. The unlabelled element at the map origin in the [previous run](https://github.com/iray-tno/hozo/actions/runs/49130409707) is gone |

## A popup while the map moves

The driver records the screen during a one-second pan and a fling. The map
draws a circle itself, the popup carries a swatch, and
`scripts/popup-trail.mjs` reads both from every frame of the recording, so
the distance between them needs no clock. From
[run 49218782670](https://github.com/iray-tno/hozo/actions/runs/49218782670),
on one simulator at 60 frames a second:

| | Pan | Fling |
| --- | ---: | ---: |
| The map moved | 146 pt | 206 pt |
| Fastest | 206 pt/s | 401 pt/s |
| Frames in which the map moved / the popup moved | 29 / 29 | 62 / 63 |
| Furthest the popup was from its place | 5 pt | 11 pt |
| The delay that fits best | 15 ms | 11 ms |
| Off its place at the end | 0 pt | 0 pt |

The popup follows one frame behind: the map moves, and the popup moves in the
next frame. It does not wait for the map to stop. The distance is therefore
what the map covers in a frame, and grows with the speed of the gesture.

This shows how the popup behaves, not how many milliseconds a phone takes.
The run fails if the popup stops moving along, or does not come back to its
place. It sets no limit on the delay.

## Not measured

- What VoiceOver says, and whether activating an entry of the list reaches
  `onPress`. Both need a person.
- How far a popup trails the map on a phone. A slower phone may take longer
  than the simulator to answer a projection, and a 120 Hz screen leaves half
  the time for it. In the run above `Popup` dropped an answer that arrived
  after the next camera event, so had every answer been that late, the popup
  would have waited for the map to stop. The simulator did not show this. It
  now takes late answers in order, so it would trail further instead; a unit
  test with delayed answers covers that, not a device.
