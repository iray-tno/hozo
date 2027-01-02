#!/usr/bin/env bash
# Portable Three.js textured-triangle perspective fidelity and Skia frame cost
# on the Android emulator (#3245): rebuilds the release APK from
# `three-texture-perspective.js`, runs real Skia offscreen `drawVertices` +
# `readPixels`, and saves `[hozo-three-textures]` lines into
# `three-textures-android.txt`.
#
# Run inside the emulator step after `android-charts-scale.sh` on the same
# device. The emulator draws with SwiftShader, so frame timings are an upper
# bound rather than mobile GPU FPS.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
package=com.hozonativedemo
activity="${package}/.MainActivity"
apk="$here/../android/app/build/outputs/apk/release/app-release.apk"
out="${PWD}/three-textures-android.txt"

(cd "$here/../android" &&
  ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 -PhozoEntryFile=three-texture-perspective.js --no-daemon -q)

adb shell settings delete secure enabled_accessibility_services 2>/dev/null || true
adb shell settings put secure accessibility_enabled 0 2>/dev/null || true
adb shell am force-stop "$package" || true
adb install -r "$apk" > /dev/null
adb logcat -c
adb shell am start -W -n "$activity" > /dev/null

finished=
for _ in $(seq 1 180); do
  if adb logcat -d -v raw -s ReactNativeJS:I | grep -qF '[hozo-three-textures] done'; then
    finished=1
    break
  fi
  if adb logcat -d -v raw -s ReactNativeJS:E | grep -qF '[hozo-three-textures] error'; then
    adb logcat -d -v raw -s ReactNativeJS:E | grep -F '[hozo-three-textures]' || true
    exit 1
  fi
  sleep 1
done
adb logcat -d -v raw -s ReactNativeJS:I | grep -F '[hozo-three-textures]' > "$out" || true
adb shell getprop ro.build.version.release | sed 's/^/android /' >> "$out" || true
cat "$out"
[ -n "$finished" ] || {
  echo '::error::the three-texture-perspective run did not finish in 180 s'
  adb logcat -d -v brief -b crash | tail -40 || true
  exit 1
}
