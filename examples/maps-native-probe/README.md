# maps-native-probe

The Android emulator and iOS simulator probe for `@hozo/maps` (RFC 022 §6, measurement 1): a
map, a GeoJSON layer and a marker over `@maplibre/maplibre-react-native`,
with every event logged under `HOZO_MAPS`. Results and how to run it are in
[`docs/measurements/maps-android.md`](../../docs/measurements/maps-android.md)
and [`docs/measurements/maps-ios.md`](../../docs/measurements/maps-ios.md).

```sh
pnpm --filter @hozo/example-maps-native-probe prebuild:android
cd examples/maps-native-probe/android && ./gradlew assembleRelease
```

On Windows the build fails inside this repository on a path over 260
characters; the measurement page says how it was run there.
