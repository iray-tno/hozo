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
  probe, and fails when a result below changes in either direction.
- [First run](https://github.com/iray-tno/hozo/actions/runs/49107692404)
  and [recheck after #2744 and #2745](https://github.com/iray-tno/hozo/actions/runs/49130409707).
  Each run retains screenshots and trees in `hozo-maps-ios` for 30 days.

## Results

| Check | Result |
| --- | --- |
| The map draws, with the raster and fill layers, the marker's React view, the popup and the position dot | Holds (screenshot) |
| `onDidFinishLoadingMap` and `onRegionDidChange` reach the app; a pan is reported as the user's | Holds |
| A press on the polygon reaches the source's `onPress`, with the feature once, and the map's | Holds |
| A press on the empty map reaches only the map's `onPress`, at the place pressed | Holds |
| A press on the marker reaches its child and the marker itself | Holds. Both taps logged `pin pressable` and then `marker press office` once each |
| A press on the marker does not reach the map's `onPress` | Holds. Neither tap logged a map press after #2744 fixed #2742 |
| A press on the popup's button reaches it, and not the map | Holds |
| The popup sits at its point after a resize, and after a pan | Holds: 7.7 pt above it for an 8 pt offset, with the point rounded to 1 pt |
| A changed position reaches `UserLocation`'s `onUpdate` | Holds: `simctl location set 5,15` arrives as `15.00,5.00` |
| Tiles are requested at the rewritten URL, with the parameter and the header | Holds: 13 of 13 requests |

## The accessibility tree

As `idb ui describe-all` reads it:

| Check | Result |
| --- | --- |
| The list's entries: "Square", "Office" and "Your location" | Holds. They are in the tree although the map covers them |
| The popup's button "Open square" | Holds |
| The map's `accessibilityLabel` | **Does not hold.** Nothing in the tree carries it (#2743) |
| The marker button carries the pin label | Holds. The annotation button now reads "Office pin" after #2745. The list entry remains "Office" |
| Every element has a label | **Does not hold.** One unlabelled 32 × 32 pt `GenericElement` remains at the map's top left (#2743) |

## Not measured

- What VoiceOver says, and whether activating an entry of the list reaches
  `onPress`. Both need a person.
- How far a popup trails the map during a pan or a fling. A simulator's
  frame timing would not answer for a phone.
