#!/usr/bin/env bash
# What TalkBack says about the acceptance screen, read off a running
# emulator.
#
# `android-smoke.sh` reads the accessibility tree, which is what TalkBack
# reads *from*. This reads what it says: `speech-log/` is a text-to-speech
# engine that logs every utterance under the `HozoSpeech` tag, it is made
# the default engine, TalkBack is switched on through secure settings, and
# Tab is sent until focus comes back round to where it started.
#
# Needs an image that ships TalkBack -- API 36 does, API 34 does not -- and
# the release APK plus the speech-log APK already built.
#
# Writes `talkback-speech.json` (every step and what it said) and a
# screenshot at the start and the end. The log is written on the way out
# whichever way the run ends, because a failure is when it is worth reading.
# Fails when TalkBack said fewer than MIN_SPOKEN distinct things, because a
# silent reader is the failure a green run hides.

set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
package=com.hozonativedemo
activity="${package}/.MainActivity"
apk="$here/../android/app/build/outputs/apk/release/app-release.apk"
speech_apk="$here/../speech-log/build/outputs/apk/debug/speech-log-debug.apk"
engine=dev.hozo.speechlog
talkback=com.google.android.marvin.talkback
talkback_service="$talkback/com.google.android.marvin.talkback.TalkBackService"

MAX_STEPS=${MAX_STEPS:-40}
MIN_SPOKEN=${MIN_SPOKEN:-3}

# What went wrong, and then what TalkBack had been saying when it did.
#
# The speech first, because that is what this script is about. It used to
# print 150 unfiltered logcat lines, and at failure time those were whatever
# the emulator happened to be doing -- `WifiScoreCard`, `InetDiagMessage`,
# `HwcComposer`. The utterances are tagged and were minutes old by then, so
# not one of them survived in the tail. A run once needed exactly those lines
# and the dump carried none (#480).
fail() {
  echo "::error::$*"
  adb exec-out screencap -p > ./talkback-failed.png 2>/dev/null || true
  echo '--- what TalkBack said (last 50) ---'
  spoken | tail -50 | sed 's/^/  /' || true
  # Still some, for the failures that are not about speech at all: a crashed
  # app, a dead emulator, an install that did not take.
  echo '--- logcat (tail) ---'
  adb logcat -d -v brief | tail -40 || true
  exit 1
}

# Every utterance so far, one per line, in order.
spoken() {
  adb logcat -d -v raw -s HozoSpeech:I | tr -d '\r' | grep -v '^--------- ' || true
}

# Acceptance-app markers with logcat timestamps. These are deliberately not
# screen-reader announcements: announcing the measurement would itself move
# or interrupt TalkBack's cursor. The app records the Dialog close edge and
# Android's subsequent window-focus signal; their presence and spacing tell
# us which restore path ran without changing that path.
focus_trace() {
  adb logcat -d -v epoch -s ReactNativeJS:I \
    | tr -d '\r' \
    | grep '\[hozo-dialog-focus\]' \
    || true
}

# TalkBack's own account of what it did with focus, when asked for (#484).
#
# Every focus decision TalkBack takes on a window change is logged by
# `FocusProcessorForScreenStateChange`: `result=SUCCESS` when it placed focus
# itself, `FAIL_HAS_VALID_FOCUS` when it found focus already valid and left
# it. That is the question #484 cannot answer from speech alone -- whether our
# restore was overwritten, and by which of TalkBack's strategies -- but it is
# logged at DEBUG and TalkBack ships at ERROR.
#
# The level is a preference, `pref_log_level`, read from device-protected
# storage when the service starts (`TalkBackService.reloadPreferenceLogLevel`
# in google/talkback). So it is written there before TalkBack is switched on.
# That needs `adb root`, which a `google_apis` image allows.
#
# Opt-in, and not only for the noise: VERBOSE makes TalkBack do more work on
# exactly the path being timed. A run with it is compared with runs that also
# had it, never with the ordinary ones.
TALKBACK_LOG=${TALKBACK_LOG:-0}
talkback_log_file=./talkback-internal.log

enable_talkback_log() {
  adb root > /dev/null 2>&1 || true
  adb wait-for-device
  # adbd restarts as root, and its shell is not there until it has.
  for _ in $(seq 1 10); do
    [ "$(adb shell id -u 2> /dev/null | tr -d '\r')" = 0 ] && break
    sleep 1
  done
  if [ "$(adb shell id -u 2> /dev/null | tr -d '\r')" != 0 ]; then
    echo "::warning::adb root is not available on this image, so TalkBack keeps its default log level and its focus decisions are not recorded"
    TALKBACK_LOG=0
    return 0
  fi
  local dir="/data/user_de/0/$talkback"
  local prefs="$dir/shared_prefs/${talkback}_preferences.xml"
  local owner local_copy
  owner="$(adb shell stat -c %u "$dir" | tr -d '\r')"
  local_copy="$(mktemp)"
  # Stopped first: a running process holds its preferences in memory and
  # would write that copy back over this one.
  adb shell am force-stop "$talkback"
  if adb shell test -f "$prefs"; then
    adb pull "$prefs" "$local_copy" > /dev/null
  else
    printf "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n</map>\n" > "$local_copy"
  fi
  # 2 is `Log.VERBOSE`. DEBUG would carry the results; VERBOSE also carries
  # why the restore actor rejected a candidate, which is the next question.
  sed -i '/name="pref_log_level"/d; s#</map>#    <string name="pref_log_level">2</string>\n</map>#' "$local_copy"
  adb push "$local_copy" /data/local/tmp/talkback-prefs.xml > /dev/null
  adb shell "mkdir -p $dir/shared_prefs \
    && cp /data/local/tmp/talkback-prefs.xml $prefs \
    && chown -R $owner:$owner $dir/shared_prefs \
    && chmod 771 $dir/shared_prefs && chmod 660 $prefs \
    && restorecon -R $dir/shared_prefs"
  # Room enough that a round's lines are still in the buffer when read.
  adb logcat -G 16M > /dev/null 2>&1 || true
  echo "TalkBack log level preference written: VERBOSE"
}

# Whether the preference took, from what TalkBack has logged since it bound
# rather than from its dump: the first run with this found no level line in
# the dump at all, while hundreds of VERBOSE lines said the level was right.
# A warning rather than a failure, since a missing log is a missing
# diagnostic, not a broken screen.
check_talkback_log() {
  local pid verbose
  pid="$(adb shell pidof "$talkback" | tr -d '\r' | awk '{print $1}' || true)"
  verbose=0
  if [ -n "$pid" ]; then
    verbose="$(adb logcat -d -v brief --pid="$pid" | grep -c '^[VD]/' || true)"
  fi
  echo "TalkBack has logged $verbose VERBOSE/DEBUG lines since it started"
  [ "$verbose" -gt 0 ] ||
    echo "::warning::TalkBack has logged nothing below ERROR, so the preference did not take and its focus decisions will be missing from $talkback_log_file"
}

device_now() {
  adb shell date +%s | tr -d '\r'
}

# One dismissal on one clock: TalkBack's lines and the app's markers since `$1`
# (device epoch seconds), merged by timestamp. The app's restore and
# TalkBack's own decision only mean something next to each other -- TalkBack
# holds its decision until 550 ms into the transition, and both of our delays
# are shorter than that.
talkback_timeline() {
  local pid
  pid="$(adb shell pidof "$talkback" | tr -d '\r' | awk '{print $1}' || true)"
  {
    [ -z "$pid" ] || adb logcat -d -v epoch -T "$1.000" --pid="$pid"
    adb logcat -d -v epoch -T "$1.000" -s ReactNativeJS:I | grep '\[hozo-dialog-focus\]'
  } | tr -d '\r' | grep -v '^--------- ' | sort -s -n -k1,1 || true
}

# `uiautomator` must not run while TalkBack is on. Its UiAutomation connection
# suppresses every other accessibility service, so TalkBack says "TalkBack
# off" and the rest of the run is silence -- which a dump added for
# diagnosis did once, and a count of phrases then passed.
talkback_off() {
  spoken | grep -q '^TalkBack off$'
}
# Until the log has stopped growing for three seconds, up to twenty. TalkBack
# announces the app and the screen on its own after it binds, and arrives
# late enough that a method tried too soon is credited with speech it did
# not cause -- one run said "moving with: key" on exactly that, and every
# step after it was silent.
settle() {
  local last now quiet=0
  last="$(spoken | wc -l)"
  for _ in $(seq 1 20); do
    sleep 1
    now="$(spoken | wc -l)"
    if [ "$now" = "$last" ]; then
      quiet=$((quiet + 1))
      [ "$quiet" -lt 3 ] || return 0
    else
      quiet=0
      last=$now
    fi
  done
}

# `talkback-speech.json`, on the way out, whichever way that is.
#
# It used to be written after the dialog assertions, so any assertion that
# failed skipped it: the artifact of a failed run held two screenshots and no
# speech at all, and the run that most needs the log was the only kind that
# never produced one (#480).
#
# From an EXIT trap instead, so the walk's own record survives a failure
# anywhere after it -- and before it too, since `fail` is reachable while
# there is still no APK, no app and no TalkBack. Missing files read as empty
# rather than as an error, and the whole thing is swallowed: a diagnostic
# that fails must not replace the exit code that says what actually went
# wrong.
write_speech_log() {
  node --eval '
    const fs = require("node:fs")
    const [steps, dialog, trace, calendar, pickers, all] = process.argv.slice(1)
    const rows = (file) => {
      if (!file || !fs.existsSync(file)) return []
      return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => {
        const [step, said] = line.split("\t")
        return { step, said: said ? said.split("|") : [] }
      })
    }
    const log = {
      method: "tab",
      utterances: all.split("\n").filter(Boolean),
      steps: rows(steps).map((row) => ({ ...row, step: Number(row.step) })),
      dialog: rows(dialog),
      focusTrace: rows(trace),
      calendar: rows(calendar),
      pickers: rows(pickers),
    }
    fs.writeFileSync("talkback-speech.json", JSON.stringify(log, null, 2) + "\n")
  ' "${steps_file:-}" "${dialog_file:-}" "${trace_file:-}" "${calendar_file:-}" \
    "${pickers_file:-}" "$(spoken)" || true
}
trap write_speech_log EXIT

adb shell settings put global hide_error_dialogs 1 > /dev/null 2>&1 || true

[ -f "$apk" ] || fail "no release APK at $apk"
# Gradle names the APK after the project directory, and that has changed
# before; take whatever the debug build produced.
[ -f "$speech_apk" ] || speech_apk="$(ls "$here"/../speech-log/build/outputs/apk/debug/*.apk 2>/dev/null | head -1)"
[ -f "$speech_apk" ] || fail "no speech-log APK -- did its assembleDebug run?"

if ! adb shell pm list packages "$talkback" | grep -q "$talkback"; then
  echo 'accessibility packages on this image:'
  adb shell pm list packages | grep -i -E 'access|talk|marvin' | sed 's/^/  /' || echo '  (none)'
  fail "this image has no TalkBack (the API 34 one does not; 33, 35 and 36 do)"
fi
echo "TalkBack: $(adb shell dumpsys package "$talkback" | grep -m1 versionName | tr -d '\r' | xargs)"
if [ "$TALKBACK_LOG" = 1 ]; then
  enable_talkback_log
fi

echo "installing the speech log and the app"
adb install -r "$speech_apk"
adb install -r "$apk"

adb shell settings put secure tts_default_synth "$engine"
# Kept rather than only printed. If the start-up burst goes missing below,
# this is what separates "the engine is not ours" from "the timing was bad",
# and the old warning guessed between them.
default_engine="$(adb shell settings get secure tts_default_synth | tr -d '\r')"
echo "default engine: $default_engine"

adb logcat -c
adb shell am start -W -n "$activity" > /dev/null
sleep 12
[ -n "$(adb shell pidof "$package" | tr -d '\r')" ] || fail "$package did not stay up"

note() { adb shell log -t ReactNativeJS "'[tb] >> $1'"; }
step() { note "$1"; adb shell input keyevent "$2"; sleep "${3:-3}"; }
tabs() { for _ in $(seq 1 "$1"); do adb shell input keyevent KEYCODE_TAB; sleep 1; done; }
wheel() { for _ in $(seq 1 "$1"); do adb shell input mouse scroll 400 900 --axis "VSCROLL,$2" || true; done; sleep 3; }
mode() { note "touch mode $(adb shell dumpsys input | tr -d '\r' | grep -i 'touchmode' | head -2 | xargs)"; }
# The first key attaches a keyboard and Android starts the activity again.
adb shell input keyevent KEYCODE_TAB
sleep 8
step 'tab a' KEYCODE_TAB
step 'tab b' KEYCODE_TAB
step 'tab c' KEYCODE_TAB
step 'enter' KEYCODE_ENTER
step 'enter' KEYCODE_ENTER
note '22 tabs'
tabs 22
step 'enter' KEYCODE_ENTER
mode
note 'wheel a little'
wheel 2 -2
mode
step 'enter, a little away' KEYCODE_ENTER
note 'wheel far down'
wheel 60 -10
mode
adb exec-out screencap -p > ./talkback-start.png
step 'enter, far away' KEYCODE_ENTER
step 'tab from there' KEYCODE_TAB
step 'tab from there' KEYCODE_TAB
step 'tab from there' KEYCODE_TAB
adb exec-out screencap -p > ./talkback-al.png
step 'enter after three tabs' KEYCODE_ENTER
adb logcat -d -v time -s ReactNativeJS:I | tr -d '\r' | sed 's/^/DIAG KEY /'
exit 0

# On after the app, so its first announcement is of this screen rather than
# of the launcher.
#
# Notifications granted first: on its first start TalkBack asks for them,
# and the permission dialog takes focus from the app -- the first run read
# "Allow Android Accessibility Suite to send you notifications?" and then
# could not move at all.
adb shell pm grant "$talkback" android.permission.POST_NOTIFICATIONS 2>/dev/null || true
echo "switching TalkBack on"
adb shell settings put secure enabled_accessibility_services "$talkback_service"
adb shell settings put secure accessibility_enabled 1
# Polled rather than slept: binding took under eight seconds on one run and
# over eight on the next.
bound=
for _ in $(seq 1 30); do
  if adb shell dumpsys accessibility | tr -d '\r' | grep -q 'TalkBackService'; then bound=1; break; fi
  sleep 1
done
[ -n "$bound" ] || fail "TalkBack is not bound thirty seconds after enabling it"
# For the first thing it says, and then for the rest of the burst.
#
# `settle` alone returns as soon as the log has been quiet for three seconds,
# and on a slow boot that is satisfied *before* TalkBack has said anything at
# all -- so the start-up burst was recorded as silence on runs where nothing
# was wrong (#465). Waiting for the first line to arrive, on its own budget,
# is what makes the quiet window mean "it has finished" rather than "it has
# not started".
for _ in $(seq 1 20); do
  [ -z "$(spoken)" ] || break
  sleep 1
done
settle
adb exec-out screencap -p > ./talkback-start.png 2>/dev/null || true
if [ "$TALKBACK_LOG" = 1 ]; then
  check_talkback_log
fi

initial="$(spoken)"
echo "said on start:"
printf '%s\n' "$initial" | sed 's/^/  /'
step 'tab: select all' KEYCODE_TAB 5
step 'tab: total' KEYCODE_TAB 5
step 'enter sorts' KEYCODE_ENTER 5
step 'tab: first row' KEYCODE_TAB 5
step 'enter chooses' KEYCODE_ENTER 5
step 'tab: second row' KEYCODE_TAB 5
note '20 tabs'
tabs 20
sleep 4
step 'enter chooses the 22nd' KEYCODE_ENTER 5
adb logcat -d -v time -s ReactNativeJS:I HozoSpeech:I | tr -d '\r' | sed 's/^/DIAG TB /'
