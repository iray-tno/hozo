#!/bin/bash
# Bundles the app for petasos, which runs this in the directory of the app. Set the app's test environment here if it has one.
# usage: bundle.sh <ios|android> <out.js> <assets directory>
set -euo pipefail
run_cli() {
  local bin=$1 dir=$PWD; shift
  while true; do
    if [ -x "$dir/node_modules/.bin/$bin" ]; then exec "$dir/node_modules/.bin/$bin" "$@"; fi
    [ "$dir" != "/" ] || break
    dir=$(dirname "$dir")
  done
  exec npx --no-install "$bin" "$@"
}
entry=$(node -e "require('expo/scripts/resolveAppEntry')" "$PWD" "$1" absolute | tail -1)
run_cli expo export:embed --platform "$1" --dev false --minify false \
  --entry-file "$entry" --bundle-output "$2" --assets-dest "$3"
