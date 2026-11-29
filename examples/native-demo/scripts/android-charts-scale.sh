#!/usr/bin/env bash
# Charts at scale on the Android emulator (#2337): the APK rebuilt from
# `charts-scale.js`, launched, and its timings kept in
# `charts-scale-android.txt` with a screenshot beside them.
#
# Run inside the emulator step after `android-canvas.sh`, which it follows
# on the same device: it replaces that APK, and TalkBack, which that script
# leaves on, is turned off first so the timings are the charts' alone.
#
# The emulator draws with SwiftShader, a CPU renderer, so a frame costs
# more here than on a phone's GPU: these numbers are an upper bound, and
# the doc that quotes them says so. Not a check: the workflow does not fail
# the job on it.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
package=com.hozonativedemo
activity="${package}/.MainActivity"
apk="$here/../android/app/build/outputs/apk/release/app-release.apk"
out="${PWD}/charts-scale-android.txt"

(cd "$here/../android" &&
  ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 -PhozoEntryFile=charts-scale.js --no-daemon -q)

adb shell settings delete secure enabled_accessibility_services 2>/dev/null || true
adb shell settings put secure accessibility_enabled 0 2>/dev/null || true
adb shell am force-stop "$package" || true
adb install -r "$apk" > /dev/null
adb logcat -c
adb shell am start -W -n "$activity" > /dev/null

finished=
for _ in $(seq 1 600); do
  if adb logcat -d -v raw -s ReactNativeJS:I | grep -qF '[hozo-charts-scale] done'; then
    finished=1
    break
  fi
  sleep 1
done
adb logcat -d -v raw -s ReactNativeJS:I | grep -F '[hozo-charts-scale]' > "$out" || true
adb exec-out screencap -p > ./charts-scale-android.png 2>/dev/null || true
adb shell getprop ro.build.version.release | sed 's/^/android /' >> "$out" || true
cat "$out"
[ -n "$finished" ] || {
  echo '::error::the charts-scale run did not finish in 600 s'
  adb logcat -d -v brief -b crash | tail -40 || true
  exit 1
}
