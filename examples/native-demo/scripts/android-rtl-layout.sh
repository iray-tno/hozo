#!/usr/bin/env bash
# Exercise Fabric/Yoga with RN's default swap in fresh LTR and RTL processes.
set -euo pipefail

package=com.hozonativedemo
activity="${package}/.MainActivity"
scripts="$(dirname "$0")"
out=artifacts/native-rtl-layout
mkdir -p "$out"
adb shell getprop > "$out/android-properties.txt"
adb install -r "${1:?pass the RTL probe APK}"

failed=0
for direction in ltr rtl; do
  adb shell am force-stop "$package"
  rtl=false
  if [[ "$direction" = rtl ]]; then rtl=true; fi
  adb shell am start -W -n "$activity" --ez hozoForceRtlForProbe "$rtl" > "$out/$direction-launch.txt"
  : > "$out/$direction.log"

  # Poll for the full receipt from this launch, not arbitrary frame counts
  # or old lines from the other direction.
  for _ in $(seq 1 45); do
    pid="$(adb shell pidof "$package" | tr -d '\r\n' || true)"
    if [[ -n "$pid" ]]; then
      adb logcat -d --pid="$pid" -s -v raw ReactNativeJS:I > "$out/$direction.log"
      if grep -Fq '[hozo-rtl-layout] ' "$out/$direction.log"; then break; fi
    fi
    sleep 1
  done
  adb exec-out screencap -p > "$out/$direction.png" || true
  adb logcat -d -b crash > "$out/$direction-crashes.log" || true
  if ! node "$scripts/check-rtl-layout.mjs" "$direction" "$out/$direction.log" | tee "$out/$direction.json"; then
    failed=1
  fi
done
adb shell am force-stop "$package"
exit "$failed"
