#!/usr/bin/env bash
# Charts at scale on the iOS simulator (#2337): the Release app rebuilt from
# `charts-scale.js`, launched on the simulator `ios-smoke.sh` booted, and
# its timings kept in `charts-scale-ios.txt` with a screenshot beside them.
#
# Run after every step that reads the acceptance app, since it replaces
# that app's bundle. The simulator runs on the Mac's CPU and GPU, so its
# numbers are the runner's, not a phone's. Not a check: the workflow does
# not fail the job on it.
set -euo pipefail

bundle_id=com.hozonativedemo
process_name=HozoNativeDemo
here="$(cd "$(dirname "$0")" && pwd)"
ios="${here}/../ios"
app="${ios}/build/Build/Products/Release-iphonesimulator/${process_name}.app"
out="${PWD}/charts-scale-ios.txt"
raw="${PWD}/charts-scale-ios.log"
udid="${IOS_UDID:?ios-smoke.sh exports IOS_UDID; run it first}"

xcodebuild \
  -workspace "${ios}/HozoNativeDemo.xcworkspace" \
  -scheme HozoNativeDemo \
  -configuration Release \
  -sdk iphonesimulator \
  -derivedDataPath "${ios}/build" \
  CODE_SIGNING_ALLOWED=NO \
  ENTRY_FILE=charts-scale.js \
  build > charts-scale-ios-build.log 2>&1 || {
  tail -60 charts-scale-ios-build.log
  echo '::error::the charts-scale entry did not build for iOS'
  exit 1
}
grep -aq 'charts-scale' "${app}/main.jsbundle" || {
  echo '::error::the rebuilt bundle is not the charts-scale entry: ENTRY_FILE was not used'
  exit 1
}

# JavaScript's errors reach the unified log through React Native's logger;
# the stream starts before the launch so the first result is not missed.
xcrun simctl spawn "$udid" log stream --style compact \
  --predicate "process == \"${process_name}\"" > "$raw" 2>&1 &
log_pid=$!
trap 'kill "$log_pid" 2>/dev/null || true' EXIT

xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
xcrun simctl install "$udid" "$app"
xcrun simctl launch "$udid" "$bundle_id"

finished=
for _ in $(seq 1 600); do
  if grep -qF '[hozo-charts-scale] done' "$raw"; then
    finished=1
    break
  fi
  sleep 1
done
xcrun simctl io "$udid" screenshot "${PWD}/charts-scale-ios.png" > /dev/null 2>&1 || true
sed -n 's/.*\(\[hozo-charts-scale\] .*\)$/\1/p' "$raw" | awk '!seen[$0]++' > "$out" || true
xcrun simctl list devices booted | grep -F "$udid" | sed 's/^ */device /' >> "$out" || true
cat "$out"
xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
[ -n "$finished" ] || {
  echo '::error::the charts-scale run did not finish in 600 s'
  tail -40 "$raw" || true
  exit 1
}
