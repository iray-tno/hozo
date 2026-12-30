#!/usr/bin/env bash
# Builds the plain app for every variant, then counts. Needs an emulator that is up, and an Android SDK.
# Usage: ci-cover.sh BEFORE_SHA AFTER_SHA
set -euo pipefail
cd "$(dirname "$0")"
export MLN=/tmp/mln
[ -d "$MLN" ] || git clone -q --filter=blob:none --no-checkout https://github.com/iray-tno/maplibre-native "$MLN"
./prepare.sh "$1" "$2"
curl -fsSL -o /tmp/gradle.zip https://services.gradle.org/distributions/gradle-8.13-bin.zip
unzip -q -o /tmp/gradle.zip -d /tmp
/tmp/gradle-8.13/bin/gradle --no-daemon -q assembleDebug
rm -rf apks && mkdir apks && find app/build/outputs/apk -name '*.apk' -exec cp {} apks/ \;
ls apks
for renderer in vulkan opengl; do ./measure.sh apks "$renderer" 24 before after; done
mv out out-count
for renderer in vulkan opengl; do FLASH=1 ./measure.sh apks "$renderer" 8 first before after idle; done
mv out out-flash
