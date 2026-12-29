# maps-native-probe

The Android emulator and iOS simulator probe for `@hozo/maps` (RFC 022 §6, measurement 1): a
map, a GeoJSON layer and a marker over `@maplibre/maplibre-react-native`,
with every event logged under `HOZO_MAPS`. Results and how to run it are in
[`docs/measurements/maps-android.md`](../../docs/measurements/maps-android.md)
and [`docs/measurements/maps-ios.md`](../../docs/measurements/maps-ios.md).

The `native-maps` workflow also runs `scripts/android-talkback.sh` on a fresh
API 36 emulator. That release build sets `EXPO_PUBLIC_MAPS_TALKBACK=1` to omit
the HTTP raster fixture; it does not test tile request transforms.
Do not run it on a personal device: it replaces the active
accessibility services and TTS engine. The `maps-talkback` artifact separates
each entry's focus and utterances from its click and application callback.
Targeted focus does not test swipe discovery or human double-tap gestures.

```sh
pnpm --filter @hozo/example-maps-native-probe prebuild:android
cd examples/maps-native-probe/android && ./gradlew assembleRelease
```

On Windows the build fails inside this repository on a path over 260
characters; the measurement page says how it was run there.
