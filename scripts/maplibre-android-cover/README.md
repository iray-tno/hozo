# How often a still MapLibre map stays covered, in a plain Android app

A diagnostic for #3215, not for main. The app has no React Native: one Activity, one `MapView`, and a style with one background layer. Every variant is the published MapLibre 13.9.0 library with only `MapView.java` replaced, so the variants differ in that file alone.

| Variant | `MapView.java` |
| --- | --- |
| `before` | MapLibre's `main` at the 13.9.0 release |
| `after` | the same with the fix |
| `first` | `before`, uncovering at the first frame. Only to compare |
| `idle` | `before`, uncovering at the first `onDidBecomeIdle`. Only to compare |

## Run it

With an emulator or a device connected (the app is built for x86_64; change `abiFilters` for a phone), `ANDROID_HOME` set, and a maplibre-native clone that has both commits:

```bash
MLN=/path/to/maplibre-native ./prepare.sh ddd6423ad61ea4410adc89d542357b522cfc1eb0 AFTER_SHA
gradle assembleDebug   # Gradle 8.13 or 8.14
mkdir -p apks && find app/build/outputs/apk -name '*.apk' -exec cp {} apks/ \;
./measure.sh apks opengl 16 before after              # counts; or vulkan
FLASH=1 ./measure.sh apks opengl 8 first after idle   # what is under the cover, frame by frame
```

`measure.sh` ends with one `SUMMARY` line per style and variant. `covered` counts the maps whose screen still showed the loading colour about seven seconds after they loaded.

In GitHub Actions: run the workflow "MapLibre Android marker diagnostic" by hand on this branch. `ci-cover.sh` and `ci-upstream.sh` do the work there.

## Results

`results/` holds the rows of the runs of 2026-12-30: an Android 11 x86_64 emulator without KVM, OpenGL ES. The Vulkan library crashed in that emulator with and without the fix, so Vulkan is not measured.
