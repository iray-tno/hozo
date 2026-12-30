#!/usr/bin/env bash
# MapLibre's own checks and unit tests, and the new instrumentation test with and without the fix.
# The native library is the published 13.9.0 one, which BEFORE_SHA is the release commit of, to save its build.
# Usage: ci-upstream.sh BEFORE_SHA AFTER_SHA
set -uo pipefail
before=$1 after=$2
work=$(mktemp -d)
git clone -q --filter=blob:none https://github.com/iray-tno/maplibre-native "$work/mln" && cd "$work/mln" || exit 1
git checkout -q "$after" || exit 1
(npm ci --ignore-scripts && node platform/android/scripts/generate-style-code.mjs) >/dev/null || exit 1
cd platform/android
export BUILDTYPE=Debug IS_LOCAL_DEVELOPMENT=false RENDERER=vulkan
echo "sdk.dir=$ANDROID_HOME" > local.properties
curl -fsS -o "$work/a.aar" https://repo1.maven.org/maven2/org/maplibre/gl/android-sdk-vulkan/13.9.0/android-sdk-vulkan-13.9.0.aar
mkdir -p MapLibreAndroidTestApp/src/main/jniLibs/x86_64
unzip -q -j "$work/a.aar" jni/x86_64/libmaplibre.so -d MapLibreAndroidTestApp/src/main/jniLibs/x86_64
build() {
  ./gradlew -q -Pmaplibre.abis=none -PtestBuildType=debug :MapLibreAndroidTestApp:assembleVulkanDebug :MapLibreAndroidTestApp:assembleVulkanDebugAndroidTest > "$work/$1.log" 2>&1 ||
    { echo "BUILD $1 failed"; tail -40 "$work/$1.log"; return 1; }
  mkdir -p "$work/$1"
  cp MapLibreAndroidTestApp/build/outputs/apk/vulkan/debug/*.apk "$work/$1/app.apk"
  cp MapLibreAndroidTestApp/build/outputs/apk/androidTest/vulkan/debug/*.apk "$work/$1/test.apk"
  echo "BUILD $1 ok"
}
run() { adb shell am instrument -w -e class "$1" org.maplibre.android.testapp.test/org.maplibre.android.InstrumentationRunner; }
status=0
if build after; then
  git checkout -q "$before" -- MapLibreAndroid/src/main/java/org/maplibre/android/maps/MapView.java
  build before || status=1
  git checkout -q "$after" -- MapLibreAndroid/src/main/java/org/maplibre/android/maps/MapView.java
  for v in before after; do
    adb uninstall org.maplibre.android.testapp >/dev/null 2>&1
    adb uninstall org.maplibre.android.testapp.test >/dev/null 2>&1
    adb install -t -g "$work/$v/app.apk" >/dev/null && adb install -t -g "$work/$v/test.apk" >/dev/null || status=1
    for i in $(seq 10); do
      r=$(run org.maplibre.android.testapp.maps.ForegroundLoadColorTest)
      if grep -q '^OK (1 test)' <<<"$r"; then echo "TEST $v $i passed"; else echo "TEST $v $i failed: $(grep -m2 -E 'Error|xception|crash' <<<"$r" | tr '\n' ' ')"; fi
    done
  done
  for c in testapp.maps.ImageMissingTest testapp.maps.RemoveUnusedImagesTest integration.SurfaceViewReopenTest integration.TextureViewReopenTest maps.NativeMapViewTest; do
    echo "OTHER $c $(run "org.maplibre.android.$c" | grep -E '^OK|^Tests run|crash')"
  done
else
  status=1
fi
for t in checkstyle :MapLibreAndroid:testVulkanDebugUnitTest; do
  if ./gradlew -Pmaplibre.abis=none "$t" > "$work/check.log" 2>&1; then echo "CHECK $t ok"; else echo "CHECK $t failed"; tail -40 "$work/check.log"; status=1; fi
done
exit $status
