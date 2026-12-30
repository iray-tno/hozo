#!/usr/bin/env bash
# Usage: measure.sh APK_DIR RENDERER N VARIANT... ; FLASH=1 reads the screen while the map loads.
# Runs in an emulator that is already up. The variants take turns, so both meet the same conditions.
set -uo pipefail
apks=$1 renderer=$2 n=$3
shift 3
mkdir -p out
for round in 1 2; do
  for v in "$@"; do
    adb uninstall org.example.cover >/dev/null 2>&1
    adb install -t "$apks/app-$renderer-$v-debug.apk" >/dev/null || exit 1
    adb shell am instrument -w -e n "$n" -e flash "${FLASH:-0}" org.example.cover/.CoverRunner 2>&1 |
      tee -a out/raw.txt | grep --line-buffered -oE 'ROW .*|.*(crash|FAILED|Error).*' | sed -u "s/^ROW /ROW $renderer $v $round /" | tee -a out/rows.txt
  done
done
python3 "$(dirname "$0")/summary.py" out/rows.txt
