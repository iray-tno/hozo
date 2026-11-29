#!/usr/bin/env bash
# The charts on an iOS simulator, as a picture: `ios-charts.png`.
#
# The Android job draws ChartsBench from the Canvas entry and keeps a
# screenshot of it; iOS boots only the acceptance screen, which has no
# charts. So the app built for the checks before this one is rebuilt with
# `ENTRY_FILE=canvas.js` -- only the Metro script phase reruns -- then
# installed and launched on the simulator `ios-smoke.sh` booted.
#
# Run after every step that reads the acceptance app, since it replaces
# that app's bundle. Nothing compares the picture yet, as with Android's
# `gallery.png`: it is evidence for a reader (react-native-svg drawing a
# `Pattern` fill, a dashed line, an end label), not an assertion, and the
# workflow step does not fail the job on it.
set -euo pipefail

bundle_id=com.hozonativedemo
process_name=HozoNativeDemo
here="$(cd "$(dirname "$0")" && pwd)"
ios="${here}/../ios"
app="${ios}/build/Build/Products/Release-iphonesimulator/${process_name}.app"
screenshot="${PWD}/ios-charts.png"
udid="${IOS_UDID:?ios-smoke.sh exports IOS_UDID; run it first}"

xcodebuild \
  -workspace "${ios}/HozoNativeDemo.xcworkspace" \
  -scheme HozoNativeDemo \
  -configuration Release \
  -sdk iphonesimulator \
  -derivedDataPath "${ios}/build" \
  CODE_SIGNING_ALLOWED=NO \
  ENTRY_FILE=canvas.js \
  build > ios-charts-build.log 2>&1 || {
  tail -60 ios-charts-build.log
  echo '::error::the Canvas entry did not build for iOS'
  exit 1
}

# The bundle is Hermes bytecode, but its strings survive: the test id is
# how this says the rebuild took the Canvas entry rather than leaving the
# acceptance bundle in place.
grep -aq 'charts-bench' "${app}/main.jsbundle" || {
  echo '::error::the rebuilt bundle has no ChartsBench: ENTRY_FILE was not used'
  exit 1
}

xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
xcrun simctl install "$udid" "$app"
xcrun simctl launch "$udid" "$bundle_id"

# Polled rather than slept at, as in ios-smoke.sh; then a moment more, as
# each chart lays out after its `onLayout` reports a width.
for attempt in $(seq 1 30); do
  xcrun simctl io "$udid" screenshot "$screenshot" > /dev/null 2>&1 || true
  if [ -s "$screenshot" ] && node "${here}/screen-colours.mjs" "$screenshot" 8 > /dev/null 2>&1; then
    echo "the Canvas screen drew after ${attempt}s"
    break
  fi
  sleep 1
done
sleep 3
xcrun simctl io "$udid" screenshot "$screenshot" > /dev/null 2>&1
echo "kept ${screenshot}"
xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
