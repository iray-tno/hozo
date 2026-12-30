#!/usr/bin/env bash
# Usage: prepare.sh BEFORE_SHA AFTER_SHA, with MLN set to a maplibre-native clone that has both
# Downloads the published 13.9.0 libraries without their MapView classes, and one MapView.java per variant.
set -euo pipefail
cd "$(dirname "$0")/app"
source=platform/android/MapLibreAndroid/src/main/java/org/maplibre/android/maps
mkdir -p libs
for pair in vulkan:android-sdk-vulkan opengl:android-sdk-opengl; do
  [ -s "libs/${pair%%:*}.aar" ] && continue
  work=$(mktemp -d)
  curl -fsS -o "$work/a.aar" "https://repo1.maven.org/maven2/org/maplibre/gl/${pair#*:}/13.9.0/${pair#*:}-13.9.0.aar"
  mkdir "$work/x"
  (cd "$work/x" && unzip -q ../a.aar && zip -q -d classes.jar 'org/maplibre/android/maps/MapView.class' 'org/maplibre/android/maps/MapView$*.class' && zip -qr ../out.aar .)
  mv "$work/out.aar" "libs/${pair%%:*}.aar"
done
for pair in "before:$1" "after:$2"; do
  to="src/${pair%%:*}/java/org/maplibre/android/maps"
  mkdir -p "$to"
  git -C "$MLN" show "${pair#*:}:$source/MapView.java" > "$to/MapView.java"
done
# Two more, only to compare: uncover at the first frame, and at the first idle.
for v in first idle; do mkdir -p "src/$v/java/org/maplibre/android/maps"; done
python3 - <<'PY'
at = 'src/%s/java/org/maplibre/android/maps/MapView.java'
s = open(at % 'before').read()
assert s.count('if (renderCount == 3) {') == 1
open(at % 'first', 'w').write(s.replace('if (renderCount == 3) {', 'if (renderCount == 1) {'))
start = s.index('  private class InitialRenderCallback ')
end = s.index('  private class GesturesManagerInteractionListener')
idle = '''  private class InitialRenderCallback implements OnDidBecomeIdleListener {
    InitialRenderCallback() {
      addOnDidBecomeIdleListener(this);
    }

    @Override
    public void onDidBecomeIdle() {
      if (maplibreMap != null && maplibreMap.getStyle() != null && maplibreMap.getStyle().isFullyLoaded()) {
        MapView.this.setForeground(null);
        removeOnDidBecomeIdleListener(this);
      }
    }

    private void onDestroy() {
      removeOnDidBecomeIdleListener(this);
    }
  }

'''
open(at % 'idle', 'w').write(s[:start] + idle + s[end:])
PY
