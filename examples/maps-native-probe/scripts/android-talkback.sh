#!/usr/bin/env bash
# Fresh CI emulator only: changes system TTS and accessibility settings.
# The driver focuses a known entry and invokes ACTION_CLICK, not a swipe or
# double tap. TalkBack itself sends the utterances to the logging TTS engine.
set -euo pipefail
out=artifacts/maps-talkback
mkdir -p "$out"
app=dev.hozo.mapsnativeprobe
driver=dev.hozo.speechlog
tb=com.google.android.marvin.talkback
phase=startup

save() {
  adb logcat -d -v epoch -s HozoSpeech:I HozoA11yDriver:I ReactNativeJS:I AndroidRuntime:E > "$out/$phase.log"
}
begin() {
  save
  adb logcat -c
  phase=$1
}
expect() {
  for _ in {1..40}; do
    if adb logcat -d -v raw -s "$1:I" | tr -d '\r' | grep -v '^--------- ' | grep -E "$2" >/dev/null; then return; fi
    sleep 1
  done
  echo "::error::$phase: missing $1 / $2"
  return 1
}
drive() {
  adb shell am broadcast -a "$driver.DRIVE" -p "$driver" --es "$1" "$2"
}

adb install -r examples/native-demo/speech-log/build/outputs/apk/debug/*.apk
adb install -r examples/maps-native-probe/android/app/build/outputs/apk/release/*.apk
adb shell dumpsys package "$tb" | grep versionName > "$out/version.txt"
adb shell settings put secure tts_default_synth "$driver"
adb shell pm grant "$tb" android.permission.POST_NOTIFICATIONS || true
adb logcat -c
trap 'save; adb exec-out screencap -p > "$out/end.png"' EXIT
adb shell am start -W -n "$app/.MainActivity"
expect ReactNativeJS 'HOZO_MAPS loaded'
adb shell settings put secure enabled_accessibility_services "$tb/$tb.TalkBackService:$driver/.AccessibilityActionService"
adb shell settings put secure accessibility_enabled 1
expect HozoA11yDriver '^ready$'
expect HozoSpeech '[[:alpha:]]'

entry() {
  local label=$1 callback=$2
  begin "$label-focus"
  drive focus "$label"
  expect HozoA11yDriver "^focus $label returned true$"
  expect HozoSpeech "^$label([^[:alnum:]]|$)"
  drive report focus
  expect HozoA11yDriver "^focused label=\"$label\" enabled=true"
  begin "$label-click"
  drive mapEntry "$label"
  expect HozoA11yDriver "^mapEntry $label returned true$"
  expect ReactNativeJS "HOZO_MAPS $callback$"
  echo "PASS TalkBack spoke $label and ACTION_CLICK reached $callback"
}
entry Office 'marker press office'
entry Square 'source press Square'
