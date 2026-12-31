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
        const [step, said, changes] = line.split("\t")
        const row = { step, said: said ? said.split("|") : [] }
        if (changes !== undefined) row.changes = changes ? changes.split("|") : []
        return row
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
# Still nothing: say what is known instead of naming a cause on no evidence.
#
# The old message was "the engine may not be in use", which is the one thing
# that would make the whole run worthless -- and it said so while the walk
# that followed read the entire screen. A run where the engine really was not
# in use looked identical, so the warning could not be acted on either way.
#
# The engine is not a guess: it was set and read back above.
if [ -z "$initial" ]; then
  if [ "$default_engine" != "$engine" ]; then
    fail "the default TTS engine is \"$default_engine\" rather than $engine, so nothing TalkBack says is being recorded"
  fi
  echo "::warning::TalkBack said nothing before the walk, though $engine is the default engine. Its start-up announcements were missed -- timing, not the engine. What the walk itself says is checked below."
fi

# Tab, because it is the only way of moving that reaches TalkBack from here.
#
# TalkBack's own "next item" was tried every way there is to send it, one
# run each, after letting its start-up announcements finish: Alt+Right from
# `input keycombination`, from the keyboard input source and from the
# emulator's hardware keyboard through its console, and a swipe right at 120
# and 300 ms. All five were silent. Tab moves *input* focus and TalkBack
# follows it and speaks, so what this reads is every focusable element in
# order -- the controls, not the heading or plain text between them. That
# half stays in `VALIDATION.md` until something can drive TalkBack's linear
# navigation.
next() { adb shell input keyevent KEYCODE_TAB; }

# Android's own keyboard announcements, which are not the app speaking.
#
# TalkBack says "Showing Password keyboard", "Showing English (US) (QWERTY)"
# and "keyboard hidden" as the emulator's IME appears, switches or goes away.
# #461 asked whether the first of those meant the email field was being
# treated as a password field. It is not:
#
#   - the demo has one TextInput and it sets no `keyboardType`,
#     `secureTextEntry` or `textContentType`;
#   - the Native `TextInput` is React Native's own, re-exported unchanged by
#     `@hozo/primitives` (`foundation.native.tsx`);
#   - the compiler emits those props only when an author writes them
#     (`crates/hozo_parser/src/jsx/` captures, `hozo_native/src/render.rs`
#     renders);
#   - and TalkBack calls the field "Edit box" throughout. A secure field it
#     would call a password.
#
# What settles it is native run 35134881739, whose two laps disagree about
# the same field: the first said "Showing Password keyboard" on the Tab that
# *left* it, and the second said "Showing English (US) (QWERTY)" on the Tab
# that entered it. A field's type does not change between laps; an IME being
# torn down and brought back does.
#
# Dropped here rather than in `spoken`, so `talkback-speech.json` still holds
# every utterance -- that is the material a person approves from. It matters
# beyond tidiness: the steps feed the `distinct` count below, which exists to
# say that TalkBack read the *screen*, and system chatter was counting
# towards it.
without_ime() {
  grep -v -i -E '^(showing .*(keyboard|qwerty).*|keyboard hidden)$' || true
}

# What TalkBack has said since the last call, joined with `|`, in `$new`.
#
# Read once, with both answers taken from that one reading. It used to read the
# log twice -- once to count it, once to slice it -- and TalkBack goes on
# speaking between those two `adb` calls. A line arriving in the gap is in the
# slice but not in the count, so the next step starts before it and says it
# again: a duplicated "Confirm your address" in the dialog step is what that
# looks like from the outside.
#
# The race is not new and is not #479's doing. That branch put two more
# processes inside each reading and so widened the window, but the window was
# always there. Removed rather than narrowed, so that the caller filtering #470
# wants can land on something that does not shift underneath it.
collect() {
  local log
  log="$(spoken)"
  if [ -z "$log" ]; then
    new=
    said_before=0
    return
  fi
  new="$(printf '%s\n' "$log" | tail -n +$((said_before + 1)) | without_ime | paste -sd '|' -)"
  # Counted from the same text rather than from a second reading. The empty
  # case is handled above because `printf` would turn it into one blank line
  # and count it as 1.
  said_before="$(printf '%s\n' "$log" | wc -l)"
}
# One Tab, and what it made TalkBack say.
advance() {
  next
  sleep 2
  settle
  collect
}

settle
said_before="$(spoken | wc -l)"
steps_file="$(mktemp)"
first=
silent=0
for step in $(seq 1 "$MAX_STEPS"); do
  advance
  # The first phrase of a step is the element; what follows is TalkBack's
  # own hints ("Double-tap and hold to long press"). The IME's chatter is
  # already gone, dropped in `collect` above.
  element="${new%%|*}"
  # Tab wraps, so a step naming the first element again is a full lap.
  if [ -n "$first" ] && [ "$element" = "$first" ]; then
    echo "  back at \"$first\" after $((step - 1)) steps"
    break
  fi
  printf '%s\t%s\n' "$step" "$new" >> "$steps_file"
  echo "  $step: ${new:-(silent)}"
  if [ -z "$new" ]; then
    silent=$((silent + 1))
    [ "$silent" -lt 5 ] || break
  else
    silent=0
    [ -n "$first" ] || first=$element
  fi
done

# --- the dialog -------------------------------------------------------------
#
# Continue opens it. Reached by Tab like everything else, opened with Enter --
# DPAD_CENTER if Enter does nothing, since which one a focused Pressable
# answers to is React Native's business -- then Tab a few times inside, then
# Back. `VALIDATION.md` asks three things of it: that opening announces
# "Confirm your address", that focus stays inside, and that dismissing
# returns focus to Continue. The first is checked through the approved
# phrases; the other two are reported as warnings until a run has shown
# what this platform actually does.
# Once by default, `DIALOG_ROUNDS` times when a run is asked to diagnose.
#
# The restore is intermittent (#484): roughly one dismissal in two lands on the
# opener and the rest land on the field above it. Rounds within one emulator
# boot are correlated: the 9-round runs in #484 varied from 8/9 to 4/9. They
# expose within-boot behavior but do not estimate a stable rate. Independent
# boots are the sampling unit, selected by `dialog_boots` in `native.yml`.
#
# The assertion changes with the count, deliberately:
#
#   DIALOG_ROUNDS=1  (default) -- report the measured destination, but warn on
#                     loss. The corrected final-control matcher proved the old
#                     hard gate was a false positive and the real behavior is
#                     intermittent across boots (#484).
#   DIALOG_ROUNDS>1  -- a diagnostic, not a gate. Every round is counted and
#                     only a clean sweep of failures is fatal, because an
#                     intermittent behaviour tried five times will fail
#                     sometimes by definition and a red job would say nothing.
#
# Said here rather than left to be discovered: a green run in the second mode
# has tolerated failures, and its rounds are not independent samples.
opener="Review email address"
dialog_file="$(mktemp)"
trace_file="$(mktemp)"
DIALOG_ROUNDS=${DIALOG_ROUNDS:-1}
restored=0
lost=0
# From the lap, which does not change between rounds.
lap_elements="$(cut -f2 "$steps_file" | sed 's/|.*//' | grep -v "^$opener\$" || true)"

for round in $(seq 1 "$DIALOG_ROUNDS"); do
  # Found again every round rather than assumed. A round that failed leaves
  # focus on the email field, and Enter there types into it instead of opening
  # anything -- so the position has to be re-established from whatever the
  # previous dismissal did.
  if [ "$TALKBACK_LOG" = 1 ]; then round_since="$(device_now)"; fi
  reached=
  for _ in $(seq 1 "$MAX_STEPS"); do
    advance
    if [ "${new%%|*}" = "$opener" ]; then reached=1; break; fi
  done
  [ -n "$reached" ] || fail "Tab never reached \"$opener\" in round $round, so the dialog cannot be opened"

  opened=
  for key in KEYCODE_ENTER KEYCODE_DPAD_CENTER; do
    adb shell input keyevent "$key"
    sleep 2
    settle
    collect
    if [ -n "$new" ]; then opened=$key; break; fi
    echo "  $key on \"$opener\": TalkBack said nothing"
  done
  [ -n "$opened" ] || fail "neither Enter nor DPAD_CENTER on \"$opener\" made TalkBack say anything"
  printf 'open %s\t%s\n' "$round" "$new" >> "$dialog_file"
  echo "  round $round opened with $opened: $new"

  for i in 1 2 3; do
    advance
    printf 'inside %s\t%s\n' "$round" "$new" >> "$dialog_file"
    echo "  round $round inside $i: ${new:-(silent)}"
    element="${new%%|*}"
    if [ -n "$element" ] && printf '%s\n' "$lap_elements" | grep -qxF "$element"; then
      echo "::warning::Tab left the dialog in round $round: it reached \"$element\", which is behind it"
    fi
  done

  trace_before="$(focus_trace | wc -l)"
  # Read before Back rather than after, and only when asked, so the ordinary
  # run's dismissal is timed exactly as it was.
  if [ "$TALKBACK_LOG" = 1 ]; then since="$(device_now)"; fi
  adb shell input keyevent KEYCODE_BACK
  sleep 2
  settle
  collect
  if [ "$TALKBACK_LOG" = 1 ]; then
    # What TalkBack did with focus on the way to the dialog: the moves it made,
    # the ones it declined, and why. The restore on dismissal reads the last
    # move it made in this window, so a dismissal is only explained next to
    # these -- under Tab it follows every control on the lap except the cards
    # and Continue (#484), and this is where that shows.
    opening="$(talkback_timeline "$((round_since - 1))" | awk -v end="$since" '$1 < end' \
      | grep -E 'FocusManagerInternal: (Node|FocusActionInfo):|TYPE_VIEW_FOCUSED|InputFocusInterp|A11yFocusInterp|AccessibilityNodeInfoUtils|Drop event|not stable|Ignore' \
      | cut -c1-500 || true)"
    printf '=== round %s, opening ===\n%s\n' "$round" "$opening" >> "$talkback_log_file"
    timeline="$(talkback_timeline "$((since - 1))")"
    printf '=== round %s ===\n%s\n' "$round" "$timeline" >> "$talkback_log_file"
    decisions="$(printf '%s\n' "$timeline" | grep -oE 'result=[A-Z_]+' | paste -sd ' ' - || true)"
    echo "  round $round TalkBack screen-state: ${decisions:-(nothing logged)}"
  fi
  trace_new="$(focus_trace | tail -n "+$((trace_before + 1))" | paste -sd '|' -)"
  printf 'trace %s\t%s\n' "$round" "$trace_new" >> "$trace_file"
  echo "  round $round focus trace: ${trace_new:-(none)}"
  printf 'dismissed %s\t%s\n' "$round" "$new" >> "$dialog_file"
  echo "  round $round dismissed: ${new:-(silent)}"
  # `|| true` so a dead app reaches the message below: `pidof` exits 1 when it
  # finds nothing, and `set -e` would otherwise end the run at this assignment
  # with no diagnosis at all -- which is how run 35129707377 ended in the smoke
  # script next door.
  still_up="$(adb shell pidof "$package" | tr -d '\r' || true)"
  [ -n "$still_up" ] || fail "Back closed the app rather than the dialog in round $round"
  # Neither the label nor an intermediate Button announcement proves the
  # final destination. TalkBack can announce the opener as a Button and then
  # move its cursor to the email field in the same dismissal. Track the last
  # control role it announced; on this acceptance screen that distinguishes
  # the opener from the only competing focus destination.
  last_control="$(printf '%s\n' "$new" | tr '|' '\n' | grep -E '^(Button|Edit box)(,|$)' | tail -n 1 || true)"
  case "$last_control" in
    Button | Button,*)
      restored=$((restored + 1))
      echo "  round $round: focus returned to \"$opener\""
      ;;
    *)
      lost=$((lost + 1))
      echo "  round $round: focus did NOT return to \"$opener\""
      ;;
  esac
done

echo "focus returned in $restored of $((restored + lost)) dismissals"
if [ "$DIALOG_ROUNDS" -le 1 ]; then
  if [ "$lost" -ne 0 ]; then
    echo "::warning::the last control TalkBack announced after dismissal was not \"$opener\" as a Button (#484)"
  fi
else
  [ "$restored" -gt 0 ] ||
    fail "focus never returned to \"$opener\" in $DIALOG_ROUNDS dismissals, so the restore is not intermittent -- it is gone"
fi

adb exec-out screencap -p > ./talkback-end.png 2>/dev/null || true

talkback_off && fail "TalkBack switched itself off during the run"
# Counted from what the steps said, not from everything: TalkBack announces
# the app and the screen on its own when it starts, so a reader that never
# moved would still pass a count of the whole log.
#
# A floor on "something was read", not a claim that every phrase came from the
# app. The device speaks through TalkBack too -- "Service, Messages is
# restoring backed up message content and data" has landed in a step four
# times -- and those phrases are counted here alongside the screen's.
#
# Left that way on purpose (#470). Separating them is not available: the
# caller UID says which app asked the engine to speak, and for a notification
# that app *is* TalkBack, because reading notifications aloud is what an
# accessibility service does. Two attempts went that way and neither could
# work. What is left -- matching wording, quietening the device, counting only
# each step's first phrase -- either eats real announcements or weakens this
# check, and the check is worth more than the tidiness.
#
# The arithmetic says the risk is small. Chatter adds about one to a count
# whose floor is three, so being fooled needs TalkBack to read nothing *and*
# the device to say three distinct things in the same run. A silent reader
# with a busy device is the one case this would miss, and nothing has ever
# produced it.
distinct=$(cut -f2 "$steps_file" | tr "|" "\n" | sort -u | grep -c . || true)
echo "TalkBack said $distinct distinct things while moving"
[ "$distinct" -ge "$MIN_SPOKEN" ] || fail "TalkBack said only $distinct distinct things, so it did not read the screen"

# Phrases a person approved, in order, as case- and whitespace-insensitive
# substrings of what was said -- the same check `examples/screen-readers`
# makes of NVDA and VoiceOver -- across the lap and then the dialog. No file
# is a warning rather than a failure: approving is the human step, and
# `talkback-speech.json` is what to approve from.
expected="$here/../expected/talkback/acceptance.txt"
if [ ! -f "$expected" ]; then
  echo "::warning::no approved phrases at examples/native-demo/expected/talkback/acceptance.txt; nothing was compared"
else
  node --eval '
    const fs = require("node:fs")
    const [expectedFile, log] = process.argv.slice(1)
    const norm = (text) => text.toLowerCase().replace(/\s+/g, " ").trim()
    const said = log.split("\n").map(norm).filter(Boolean)
    const wanted = fs.readFileSync(expectedFile, "utf8").split("\n").map(norm).filter((line) => line && !line.startsWith("#"))
    let at = 0
    const missing = []
    for (const phrase of wanted) {
      const found = said.findIndex((line, index) => index >= at && line.includes(phrase))
      if (found === -1) missing.push(phrase)
      else at = found + 1
    }
    for (const phrase of missing) console.error(`::error::TalkBack did not say, in order: ${phrase}`)
    process.exit(missing.length ? 1 : 0)
  ' "$expected" "$(cut -f2 "$steps_file" "$dialog_file" | tr "|" "\n")" || fail "TalkBack did not say what was approved"
fi

# That the list says how long it is (#525).
#
# Not in the approved phrases, because those are compared in order and this
# moves: TalkBack says it once, on entering the list, which is the start-up
# burst when that names something inside the list and the first Tab when it
# does not. So the whole log so far is read.
list_length="In list Hozo native acceptance screen, 3 items"
if ! grep -qiF "$list_length" <<< "$(spoken)"; then
  fail "TalkBack did not say how long the list is: \"$list_length\""
fi
echo "TalkBack said how long the list is"

# What TalkBack says about `@hozo/form`'s Calendar -- reported, never gated.
#
# Last, and after every assertion above has already passed, so a measurement
# cannot take a gate hostage. `::warning::` throughout and `|| true` on
# everything: nothing in this section can fail the job.
#
# It is here because the grid's accessibility design has never met a screen
# reader. Three claims are written into the component's own comments -- that
# a cell's accessible name carries the whole date, that "selected" is spoken,
# and that changing the month announces the new one -- and turning any of
# them into a gate on the first run that produces them would be approving
# them by assertion.
#
# Two of the claims cannot be reached from here at all, and saying so is
# better than a check that reports their absence as a defect.
#
# A day outside `min`/`max` is a `Pressable` with `disabled`, which React
# Native routes to `View.setEnabled(false)` -- so Android drops it from input
# focus and Tab cannot land on it. Whether such a day announces itself as
# unavailable is a question about TalkBack's *linear* navigation, which this
# harness cannot drive (see `next` above, and `VALIDATION.md`). That is
# `docs/decisions/001`'s subject appearing in Hozo's own grid.
#
# The grid's own `accessibilityLabel` is the other. Tab visits focusable
# leaves, and a container is not one, so the label is recorded when it turns
# up and not called missing when it does not.
#
# What the runs have established, so the next reader starts from it:
#
#   - a cell announces as its whole date and then "Button" -- "Friday,
#     September 4, 2026, Button, Double-tap to activate". The date carries,
#     and the cell reads as something operable, which was the least certain
#     of the design decisions.
#   - "selected" reaches the announcement, once the walk is long enough to
#     arrive at the selected day.
#   - paging says "October 2026", so the live region works.
#
# And two facts about the order, which the forty-two step walk settles.
#
# Tab goes down a column and then across: the Friday column top to bottom,
# then Saturday, Sunday, Monday, Tuesday, Wednesday, Thursday. Left to right
# by column, entering at whichever column focus arrived in. A calendar wants
# weeks, so this is a real finding.
#
# It is not a layout bug, and that was worth measuring rather than assuming.
# `android-smoke.sh` reads the cells' `bounds` off a dump and counts them:
# six distinct tops, seven distinct lefts, and the topmost band is a week
# from Monday to Sunday in order. The grid is laid out exactly as the styles
# ask. So the order is Android's focus sorting, not child order and not ours,
# and it belongs to any React Native grid of nested rows rather than to this
# one. What Android is sorting by is still not established; `nextFocusForward`
# is the prop that would override it, and nobody has tried.
#
# Thirty-nine cells, not forty-two. The three missing are the 31st of August
# and the 1st and 2nd of September: below `min`, so `disabled`, so
# `View.setEnabled(false)`, so not in the input focus order at all. The
# per-column counts say it exactly -- Monday, Tuesday and Wednesday have
# five where the other four have six. `docs/decisions/001` measured.
calendar_button="Show the calendar"
# The day `CalendarScreen.tsx` pins as the selected one, spelled the way
# `Intl` spells it, so the two files can be read against each other.
calendar_selected="thursday, september 10, 2026"
calendar_file="$(mktemp)"
calendar_reached=
for _ in $(seq 1 "$MAX_STEPS"); do
  advance || true
  if [ "${new%%|*}" = "$calendar_button" ]; then calendar_reached=1; break; fi
done

if [ -z "$calendar_reached" ]; then
  echo "::warning::Tab never reached \"$calendar_button\", so the calendar was not read"
else
  calendar_opened=
  for key in KEYCODE_ENTER KEYCODE_DPAD_CENTER; do
    adb shell input keyevent "$key" || true
    sleep 2
    settle || true
    collect || true
    if [ -n "$new" ]; then calendar_opened=$key; break; fi
  done
  if [ -z "$calendar_opened" ]; then
    echo "::warning::neither Enter nor DPAD_CENTER opened the calendar screen"
  else
    printf 'open\t%s\n' "$new" >> "$calendar_file"
    echo "  calendar opened with $calendar_opened: $new"

    # Whether the app survived opening the screen, asked before anything is
    # read from it.
    #
    # The first run of this section needed it. TalkBack answered with the
    # launcher -- "Home", "At a glance", "Gmail", "Google Lens" -- from the
    # step after the button was pressed, and every check below then reported
    # that the calendar had not said its own name. Which was true, and told
    # nobody anything: a release build has no red box, so a JavaScript error
    # while a screen mounts takes the process with it and leaves the reader
    # on whatever is behind.
    #
    # So the difference between "the grid said the wrong thing" and "there
    # was no grid" is worth one `pidof` and the crash buffer.
    if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
      echo "::warning::the app was gone after opening the calendar, so nothing below was measured"
      adb logcat -d -b crash -v brief 2>/dev/null | tail -40 | sed 's/^/  crash: /' || true
      adb logcat -d -v brief '*:E' 2>/dev/null |
        grep -iE 'reactnative|hermes|hozo' | tail -40 | sed 's/^/  error: /' || true
    else
      # The whole grid, forty-two cells. Twenty was the first guess and it
      # was wrong for a reason worth keeping: the order Tab uses is not the
      # order the rows are built in, so "far enough to reach the interesting
      # cell" cannot be reasoned about from the layout. Forty-two is about
      # two minutes more and leaves nothing to reason about.
      for i in $(seq 1 42); do
        advance || true
        printf 'day %s\t%s\n' "$i" "$new" >> "$calendar_file"
        echo "  calendar $i: ${new:-(silent)}"
      done

      # The month is a live region, so it is announced when it changes rather
      # than when anything focuses it -- which means pressing the button is the
      # only way to ask whether it works.
      for _ in $(seq 1 "$MAX_STEPS"); do
        advance || true
        if [ "${new%%|*}" = "Next month" ]; then break; fi
      done
      if [ "${new%%|*}" = "Next month" ]; then
        adb shell input keyevent KEYCODE_ENTER || true
        sleep 2
        settle || true
        collect || true
        printf 'paged\t%s\n' "$new" >> "$calendar_file"
        echo "  calendar paged: ${new:-(silent)}"
      else
        echo "::warning::Tab never reached the calendar's next-month button"
      fi

      calendar_said="$(cut -f2 "$calendar_file" | tr '|' '\n' | grep -v '^$' || true)"
      heard() {
        if printf '%s\n' "$calendar_said" | grep -qi -- "$2"; then
          echo "  heard: $1"
        else
          echo "::warning::the calendar never said $1 -- read talkback-speech.json"
        fi
      }
      heard 'a whole date on a cell' 'september [0-9]*, 2026'
      heard 'the month it paged to' 'october 2026'
      # `todayLabel` reaches the announcement through `accessibilityValue.text`,
      # which `BaseViewManager` joins onto the label with ", " -- so the shape
      # to look for is the date and then the word, not the word alone. Today is
      # pinned to the 24th in `CalendarScreen.tsx`.
      heard 'that a day is today' 'september 24, 2026, today'

      # Three answers, not two. The first run of this section warned that the
      # grid never called a day selected, which was true and misleading: the
      # walk had not reached the selected day at all -- twenty Tabs had gone
      # down the Friday column and the 10th is a Thursday. "Focused and not
      # announced" and "never focused" are different findings and now read
      # differently.
      selected_step="$(grep -i -- "$calendar_selected" "$calendar_file" || true)"
      if [ -z "$selected_step" ]; then
        echo "::warning::the walk never focused $calendar_selected, so selected was not measured"
      elif printf '%s\n' "$selected_step" | grep -qi 'selected'; then
        echo "  heard: that a day is selected"
      else
        echo "::warning::$calendar_selected was focused and TalkBack did not call it selected"
      fi

      # Recorded, not asserted. Tab moves between focusable leaves, so the
      # grid container is never focused and its own label is not something
      # this harness can ask about -- the same limit as the disabled days.
      if printf '%s\n' "$calendar_said" | grep -qi 'departure date'; then
        echo "  heard: the grid label, which Tab was not expected to reach"
      else
        echo "  not measurable by Tab: the grid's label, since only leaves are focused"
      fi

      # The order they came in, so a reader can see it without the log. The
      # first run went down the Friday column and then the Saturday column
      # rather than along the weeks, which is not the order the rows are
      # built in and is not yet explained.
      echo '  --- the order Tab visited them ---'
      cut -f2 "$calendar_file" | sed 's/|.*//' | sed 's/^/    /'
    fi
  fi
fi

# Replacing the screen while TalkBack is on, which used to take the process
# with it (#512).
#
# The Gallery button has always done this -- `if (showingGallery) return
# <Gallery />` unmounts the acceptance screen's `FlatList` -- and has never
# crashed here, because this script reads that button and `android-smoke.sh`
# presses it with TalkBack off. Neither half pressed it with a screen reader
# running, so the crash lived in the gap between them for as long as the
# button has existed.
#
# A gate rather than a warning, unlike everything above it. "The app is still
# there" is not a judgement about what a screen reader said, and it does not
# depend on timing: press, wait, ask for the pid.
#
# Restarted first rather than navigated back to. Whatever the calendar section
# left behind -- a modal open, focus inside it, nothing at all if it never got
# there -- is not a state this wants to reason about, and Back on the
# acceptance screen leaves the app rather than the screen.

# What TalkBack says about `TimePicker` and the two picker triggers.
#
# The Web halves are goldened phrase by phrase (#554), and what that rig said
# about them is the thing to check this against:
#
#   spinbutton, Hour, max value 12, min value 1, current value 9:30 AM
#   button, Departure, not expanded, has popup dialog
#
# Neither line can be true here, and the interesting part is how they differ.
# React Native has no `spinbutton`; the fields are `Pressable` steppers with
# `accessibilityValue.text`, and Android joins label, state and value into one
# `contentDescription` -- so the whole time has to arrive already joined, which
# is the thing `spokenExtras` does for the calendar and `TimePicker` does for
# itself. If TalkBack reads "Hour" and stops, the join is not happening.
#
# Warning-only, like the calendar section and for the same reason: this is a
# measurement rather than a contract, and nothing here is a fact the project
# has committed to yet -- with two exceptions at the end, where opening and
# dismissing a `Modal` inside a `Modal` are gates. Surviving is not a judgement
# about an announcement and does not depend on timing.
#
# What the first run established, so the next reader starts from it. The lap is
# seven items, twice over inside sixteen steps:
#
#   Increase Hour, Decrease Hour, Increase Minute, Decrease Minute,
#   "AM or PM, 9:30 AM", "Departure" (collapsed), "Dates of stay" (collapsed)
#
# Both triggers name themselves and say they are closed, which is this
# platform's answer to the Web half's "not expanded". The period button carries
# the whole time, so `accessibilityValue.text` does reach Android's single
# `contentDescription` slot.
#
# And the hour and minute *fields* are not on the lap at all. A reader can
# press "Increase Hour" and has no way to hear what the hour became -- the only
# thing that says the time is the period button, which is an accident of which
# element happened to carry the value rather than a design. The Web half makes
# each field a `role="spinbutton"` that owns its value; this side has no
# equivalent yet, and `accessibilityRole="adjustable"` with
# `onAccessibilityAction` is the shape that would.
#
# They are not missing from the tree, which is the part that says what to fix.
# `android-smoke.sh` lists "9" and "30" among the nodes that are drawn and
# undescribed: the elements exist and carry their digits as `text`, so Android
# has nothing to announce and no reason to make them focusable. What is absent
# is a description, not an element.
#
# Restarted first. The calendar section leaves a modal open, and Back on this
# screen leaves the app rather than the modal.
echo "restarting to read the pickers screen"
adb shell am force-stop "$package" || true
adb shell am start -W -n "$activity" > /dev/null
sleep 12
if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
  echo "::warning::the app did not come back, so the pickers were not read"
else
  settle || true
  pickers_button="Show the pickers"
  pickers_file="$(mktemp)"
  pickers_reached=
  for _ in $(seq 1 "$MAX_STEPS"); do
    advance || true
    if [ "${new%%|*}" = "$pickers_button" ]; then pickers_reached=1; break; fi
  done

  if [ -z "$pickers_reached" ]; then
    echo "::warning::Tab never reached \"$pickers_button\", so the pickers were not read"
  else
    adb shell input keyevent KEYCODE_ENTER || true
    sleep 2
    settle || true
    collect || true
    printf 'open\t%s\n' "$new" >> "$pickers_file"
    echo "  pickers opened: ${new:-(silent)}"

    # Before anything is read from it, for the reason the calendar section
    # gives: a release build has no red box, so a throw while a screen mounts
    # takes the process with it and leaves the reader on the launcher -- and
    # every check below would then report that the pickers said nothing, which
    # is true and tells nobody anything.
    if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
      echo "::warning::the app was gone after opening the pickers, so nothing below was measured"
      adb logcat -d -b crash -v brief 2>/dev/null | tail -40 | sed 's/^/  crash: /' || true
      adb logcat -d -v brief '*:E' 2>/dev/null |
        grep -iE 'reactnative|hermes|hozo' | tail -40 | sed 's/^/  error: /' || true
    else
      # TalkBack may say only "Button" after Enter. Keep what it said
      # separate from what actually reached the controlled picker (#762).
      picker_changes() {
        adb logcat -d -v raw -s ReactNativeJS:I | tr -d '\r' | sed -n 's/^\[hozo-picker\] //p'
      }
      picker_press() {
        local before actual
        before="$(picker_changes | wc -l)"
        adb shell input keyevent KEYCODE_ENTER
        sleep 2
        settle
        collect
        actual="$(picker_changes | tail -n +$((before + 1)))"
        printf '%s\t%s\t%s\n' "$1" "$new" "${actual//$'\n'/|}" >> "$pickers_file"
        echo "  $1: onChange=$actual; speech=${new:-(silent)}"
        [ "$actual" = "$2" ] || fail "$1 expected one change to $2, got ${actual:-(none)}"
        # Only the Enter burst counts. The field reached by the next Tab
        # already read the new time before the step buttons did (#762).
        if [ "$1" != 'departure day' ]; then
          local count
          count="$(printf '%s\n' "$new" | grep -oF "${actual##* }" | wc -l || true)"
          [ "$count" -eq 1 ] || fail "$1 expected the changed time once before Tab, got: $new"
        fi
      }

      # Leave a full lap at 9:30 for the existing speech checks. On the
      # second visit step each field once, then read its new value by Tab.
      hour_seen=
      hour_changed=
      minute_changed=
      for i in $(seq 1 22); do
        advance || true
        printf 'step %s\t%s\n' "$i" "$new" >> "$pickers_file"
        echo "  pickers $i: ${new:-(silent)}"
        case "${new%%|*}" in
          'Increase Hour')
            if [ -n "$hour_seen" ] && [ -z "$hour_changed" ]; then
              picker_press 'step hour' 'time 10:30'
              hour_changed=1
            fi
            hour_seen=1 ;;
          'Increase Minute')
            if [ -n "$hour_changed" ] && [ -z "$minute_changed" ]; then
              picker_press 'step minute' 'time 10:45'
              minute_changed=1
            fi ;;
        esac
      done
      [ -n "$minute_changed" ] || echo "::warning::Tab did not reach both time steppers in sequence"

      pickers_said="$(cut -f2 "$pickers_file" | tr '|' '\n' | grep -v '^$' || true)"
      pickers_heard() {
        if printf '%s\n' "$pickers_said" | grep -qi -- "$2"; then
          echo "  heard $1"
        else
          echo "::warning::the pickers never said $1 -- read talkback-speech.json"
        fi
      }
      pickers_heard 'the hour steppers' 'increase hour'
      pickers_heard 'the minute steppers' 'increase minute'
      # The period carries the whole time rather than its own two letters,
      # which is `accessibilityValue.text` reaching Android's single
      # `contentDescription` slot. Matched together, because "am" on its own
      # matched this line and was reported as the clock resolving.
      pickers_heard 'the period, with the whole time on it' 'am or pm, 9:30'
      pickers_heard 'the stepped hour' 'hour, 10:30'
      pickers_heard 'the stepped minute' 'minute, 10:45'
      pickers_heard "the DatePicker's trigger, with its date" 'departure date, thursday, september 10'
      pickers_heard "the DateTimePicker's trigger, with its value" 'departure, thursday, september 24'
      pickers_heard "the DateRangePicker's trigger, with its range" 'dates of stay, september'
      # Whether the expanded state reaches TalkBack, which is this platform's
      # answer to the Web half's "not expanded".
      pickers_heard 'that the pickers are closed' 'collapsed'

      # The fields themselves, as opposed to the buttons that change them.
      #
      # This is the finding. A stepper says "Increase Hour"; a field would say
      # "Hour" and its value, and nothing on the lap does. The first version of
      # this check looked for "hour" and passed on "Increase Hour" -- so it
      # reported that the fields were announced while measuring their buttons,
      # which is the one mistake this section exists to avoid making.
      if printf '%s\n' "$pickers_said" | grep -qiE '^(hour|minute)\b'; then
        echo "  heard the hour and minute fields themselves"
      else
        echo "::warning::the value fields are never announced, only their steppers -- a reader can change the time and cannot hear it"
      fi

      # And then open one, which is a `Modal` inside a `Modal`.
      #
      # The one path in `@hozo/form` that nothing has ever executed. Both
      # pickers' Native halves put their panel in React Native's own `Modal`,
      # and the screen they sit on is itself a `Modal` over the acceptance
      # screen -- so opening one nests two, with TalkBack running, which is the
      # shape #512 crashed on when a `FlatList` merely unmounted underneath it.
      #
      # Survival is a gate. Everything about what it *says* is a warning, the
      # same division the rest of this section keeps: "the app is still there"
      # is not a judgement about an announcement and does not depend on timing.
      #
      # Tab to the trigger rather than tapping coordinates. `uiautomator` must
      # not run while TalkBack is on (see the note at the top), so there is no
      # dump to take bounds from, and the trigger is found the way everything
      # else here is found -- by what TalkBack calls it.
      dialog_reached=
      for _ in $(seq 1 12); do
        advance || true
        # A prefix, not an equality, and #608 is why. The trigger now carries
        # its value in `accessibilityValue`, and `BaseViewManager` joins label
        # and value with ", " -- so this utterance is "Departure, Thursday,
        # September 24, 2026 at 9:30 AM" and an equality against "Departure"
        # matched nothing. The comma is what keeps it off "Departure date",
        # which is the `DatePicker` beside it.
        case "${new%%|*}" in "Departure, "*) dialog_reached=1; break ;; esac
      done

      if [ -z "$dialog_reached" ]; then
        echo "::warning::Tab never came back to \"Departure\", so the nested dialog was not opened"
      else
        adb shell input keyevent KEYCODE_ENTER || true
        sleep 2
        settle || true
        collect || true
        printf 'dialog open\t%s\n' "$new" >> "$pickers_file"
        echo "  DateTimePicker opened: ${new:-(silent)}"

        if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
          echo '--- logcat, crash buffer ---'
          adb logcat -d -b crash -v brief | tail -60 || true
          fail "the app died opening a Modal inside a Modal with TalkBack on -- #512's shape again"
        fi
        echo "  the app survived nesting two Modals"

        # Thirty, because twenty was not enough and the shortfall was worth
        # measuring rather than guessing at. The walk enters the grid at the
        # selected day and leaves it at the end of the month, so it spends
        # nineteen steps on cells before the clock and the Done button below
        # them -- twenty reached "Increase Hour" and stopped one control short
        # of the thing the dialog closes with.
        day_changed=
        clock_changed=
        for i in $(seq 1 30); do
          advance || true
          printf 'dialog %s\t%s\n' "$i" "$new" >> "$pickers_file"
          echo "  dialog $i: ${new:-(silent)}"
          case "${new%%|*}" in
            'Friday, September 25, 2026')
              if [ -z "$day_changed" ]; then
                picker_press 'departure day' 'departure 2026-9-25 9:30'
                day_changed=1
              fi ;;
            'Increase Hour')
              if [ -n "$day_changed" ] && [ -z "$clock_changed" ]; then
                picker_press 'departure hour' 'departure 2026-9-25 10:30'
                clock_changed=1
              fi ;;
          esac
        done
        [ -n "$clock_changed" ] || echo "::warning::Tab did not reach both halves of Departure in sequence"

        nested_said="$(grep '^dialog ' "$pickers_file" | cut -f2 | tr '|' '\n' | grep -v '^$' || true)"
        nested_heard() {
          if printf '%s\n' "$nested_said" | grep -qi -- "$2"; then
            echo "  heard $1"
          else
            echo "::warning::the nested dialog never said $1 -- read talkback-speech.json"
          fi
        }
        # The dialog's own name is recorded, not required.
        #
        # It is on the `View` that carries `accessibilityViewIsModal`, which is
        # a container, and Tab visits focusable leaves. The same fact as the
        # grid's `accessibilityLabel` two sections up: absent from this walk and
        # not absent from the app. Warning about it would report the harness's
        # reach as the component's defect, which the calendar section already
        # learned not to do.
        if printf '%s\n' "$nested_said" | grep -qi 'choose a date and time'; then
          echo "  heard the dialog's own name, which Tab was not expected to reach"
        else
          echo "  the dialog's own name is not on this walk -- it is on a container, so Tab cannot land on it"
        fi
        nested_heard 'a day in the grid' 'september'
        nested_heard 'that a day is selected, inside a nested Modal' 'selected'
        nested_heard "the dialog's clock" 'hour'
        nested_heard 'the changed time inside Departure' 'hour, 10:30'
        nested_heard 'the Done button' 'done'

        # Back, which is what a phone user presses and what `onRequestClose`
        # is wired to. Asked because a nested `Modal` dismissing is the other
        # half of the crash shape: #512 was an unmount, and this is one.
        adb shell input keyevent KEYCODE_BACK || true
        sleep 2
        settle || true
        collect || true
        printf 'dialog closed\t%s\n' "$new" >> "$pickers_file"
        echo "  after Back: ${new:-(silent)}"
        if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
          echo '--- logcat, crash buffer ---'
          adb logcat -d -b crash -v brief | tail -60 || true
          fail "the app died dismissing the inner Modal with TalkBack on"
        fi
        echo "  the app survived dismissing the inner Modal"
        # Where Back put the reader, which is the focus-return half of #762.
        # What is said after the dialog goes is the window's title and then
        # whatever has focus, so the trigger is looked for anywhere in it.
        if printf '%s\n' "$new" | grep -q 'Departure, '; then
          echo "  focus returned to the trigger that opened it"
        else
          echo "::warning::after Back, focus was not heard on the Departure trigger -- read the line above"
        fi

        # The range ends, which only a screen reader can confirm on this
        # platform: `uiautomator` reports a node's label, and "start of range"
        # travels in `accessibilityValue.text`, which TalkBack joins on at the
        # moment it speaks. Inside a picker's dialog the walk goes through the
        # month buttons and then every enabled day in order, so the 10th is
        # the thirteenth step and the 12th the fifteenth. Thirty steps, the
        # budget the dialog above needed to cross a month.
        range_reached=
        for _ in $(seq 1 12); do
          advance || true
          case "${new%%|*}" in "Dates of stay, "*) range_reached=1; break ;; esac
        done
        if [ -z "$range_reached" ]; then
          echo "::warning::Tab never reached \"Dates of stay\", so the range ends were not heard"
        else
          adb shell input keyevent KEYCODE_ENTER || true
          sleep 2
          settle || true
          collect || true
          printf 'range open\t%s\n' "$new" >> "$pickers_file"
          echo "  DateRangePicker opened: ${new:-(silent)}"
          for i in $(seq 1 30); do
            advance || true
            printf 'range %s\t%s\n' "$i" "$new" >> "$pickers_file"
            echo "  range $i: ${new:-(silent)}"
          done
          range_said="$(grep '^range [0-9]' "$pickers_file" | cut -f2 | tr '|' '\n' | grep -v '^$' || true)"
          range_heard() {
            if printf '%s\n' "$range_said" | grep -qi -- "$2"; then
              echo "  heard $1"
            else
              echo "::warning::the range grid never said $1 -- read talkback-speech.json"
            fi
          }
          range_heard 'the start of the range on its day' 'september 10, 2026, start of range'
          range_heard 'the end of the range on its day' 'september 12, 2026, end of range'
          adb shell input keyevent KEYCODE_BACK || true
          sleep 2
          settle || true
          collect || true
          echo "  after Back: ${new:-(silent)}"
          if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
            echo '--- logcat, crash buffer ---'
            adb logcat -d -b crash -v brief | tail -60 || true
            fail "the app died dismissing the DateRangePicker with TalkBack on"
          fi
        fi

        # And a choice, which closes the dialog by itself rather than by Back.
        # The walk stops at the first day that is not the selected one (the
        # 3rd, the first that `min` allows), and Enter chooses it. What is said
        # next is where focus went when the dialog closed, and the trigger
        # should now hold the chosen day.
        date_reached=
        for _ in $(seq 1 12); do
          advance || true
          case "${new%%|*}" in "Departure date, "*) date_reached=1; break ;; esac
        done
        if [ -z "$date_reached" ]; then
          echo "::warning::Tab never reached \"Departure date\", so no day was chosen"
        else
          adb shell input keyevent KEYCODE_ENTER || true
          sleep 2
          settle || true
          collect || true
          echo "  DatePicker opened: ${new:-(silent)}"
          printf 'date open\t%s\n' "$new" >> "$pickers_file"
          # A day other than the 10th: its date is the first part of what is
          # said, before ", today" or any other extra.
          chosen_day=
          for i in $(seq 1 6); do
            advance || true
            echo "  DatePicker $i: ${new:-(silent)}"
            printf 'date %s\t%s\n' "$i" "$new" >> "$pickers_file"
            day_said="$(printf '%s\n' "$new" | tr '|' '\n' | grep -oE '^[A-Z][a-z]+day, [A-Z][a-z]+ [0-9]+, [0-9]{4}' | head -1 || true)"
            if [ -n "$day_said" ] && [ "${day_said#*September 10,}" = "$day_said" ]; then
              chosen_day="$day_said"
              break
            fi
          done
          if [ -z "$chosen_day" ]; then
            echo "::warning::the walk reached no day besides the selected one, so none was chosen"
            adb shell input keyevent KEYCODE_BACK || true
          else
            adb shell input keyevent KEYCODE_ENTER || true
            sleep 2
            settle || true
            collect || true
            echo "  chose $chosen_day; then: ${new:-(silent)}"
            printf 'chose %s\t%s\n' "$chosen_day" "$new" >> "$pickers_file"
            if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
              echo '--- logcat, crash buffer ---'
              adb logcat -d -b crash -v brief | tail -60 || true
              fail "the app died choosing a day in the DatePicker with TalkBack on"
            fi
            # What is said once the dialog closes is the window's title and
            # then whatever has focus, so this says both where focus went and,
            # if it is the trigger, which day it now holds.
            if printf '%s\n' "$new" | grep -qi "departure date, $chosen_day"; then
              echo "  the dialog closed, focus returned to the trigger, and it holds the chosen day"
            elif printf '%s\n' "$new" | grep -qi 'departure date, '; then
              echo "::warning::focus returned to the trigger, but it was not heard holding $chosen_day"
            else
              echo "::warning::after the choice, focus was not heard on the DatePicker's trigger -- read the line above"
            fi
          fi
        fi
      fi

      echo '  what the pickers screen said, in order:'
      cut -f2 "$pickers_file" | sed 's/|.*//' | sed 's/^/    /'
    fi
  fi
fi

echo "restarting the app to replace its screen with TalkBack on"
adb shell am force-stop "$package" || true
adb shell am start -W -n "$activity" > /dev/null
sleep 12
[ -n "$(adb shell pidof "$package" | tr -d '\r')" ] || fail "$package did not come back up"
settle
said_before="$(spoken | wc -l)"

gallery_button="Show every primitive"
gallery_reached=
for _ in $(seq 1 "$MAX_STEPS"); do
  advance
  if [ "${new%%|*}" = "$gallery_button" ]; then gallery_reached=1; break; fi
done

if [ -z "$gallery_reached" ]; then
  echo "::warning::Tab never reached \"$gallery_button\", so the teardown was not exercised"
else
  adb shell input keyevent KEYCODE_ENTER
  sleep 3
  settle
  collect
  echo "  gallery opened: ${new:-(silent)}"
  if [ -z "$(adb shell pidof "$package" | tr -d '\r' || true)" ]; then
    echo '--- logcat, crash buffer ---'
    adb logcat -d -b crash -v brief | tail -60 || true
    fail "the app died replacing its screen while TalkBack was on -- #512 again"
  fi
  echo "  the app survived replacing its screen"
fi


# What TalkBack says for elements it never reaches by Tab -- reported, never
# gated, for the reason the Calendar section above gives: the first run that
# produces a reading should be read by a person before it is approved by an
# assertion.
#
# Tab visits focusable controls, so a heading, a meter, a count badge or a
# skeleton is never spoken by the walk above, and TalkBack's own linear
# navigation does not answer anything sent from outside (see `next`). So the
# app moves the focus itself: `hozonativedemo://census` opens
# `CensusWalk.tsx`, which sends accessibility focus to each element in turn
# through `@hozo/native` and logs `[hozo-census] <name>` just before. The
# utterances are laid against those markers by logcat time and written to
# `talkback-census.json`.
#
# A skeleton is in the list on purpose: it is hidden from assistive
# technology, and what it should produce is nothing.
echo "census walk:"
# Whole seconds: toybox `date` may not know `%N`, and the markers are seconds
# apart anyway.
census_since="$(adb shell date +%s | tr -d '\r')"
adb shell am start -a android.intent.action.VIEW -d "hozonativedemo://census" "$package" > /dev/null 2>&1 || true
census_done=
for _ in $(seq 1 45); do
  if adb logcat -d -v raw -s ReactNativeJS:I | tr -d '\r' | grep -q '\[hozo-census\] done'; then
    census_done=1
    break
  fi
  sleep 2
done
[ -n "$census_done" ] || echo "::warning::the census walk did not finish within 90 s; what it heard so far is still written"
adb logcat -d -v epoch -s ReactNativeJS:I HozoSpeech:I | tr -d '\r' | node --eval '
  const fs = require("node:fs")
  const since = Number(process.argv[1])
  const lines = fs.readFileSync(0, "utf8").split("\n")
  const heard = {}
  let current = null
  let tableLayout = null
  for (const line of lines) {
    const match = /^\s*(\d+\.\d+)\s+\d+\s+\d+\s+[A-Z]\s+(\S+?)\s*:\s?(.*)$/.exec(line)
    if (!match || Number(match[1]) < since) continue
    const [, , tag, text] = match
    const marker = /\[hozo-census\] (\S+)/.exec(text)
    const layout = /\[hozo-census-layout\] (.*)$/.exec(text)
    if (tag === "ReactNativeJS" && layout) {
      tableLayout = layout[1].trim()
    } else if (tag === "ReactNativeJS" && marker) {
      current = marker[1] === "done" ? null : marker[1]
      if (current) heard[current] = heard[current] ?? []
    } else if (tag === "HozoSpeech" && current) {
      heard[current].push(text.trim())
    }
  }
  fs.writeFileSync(
    "talkback-census.json",
    JSON.stringify({ ...heard, "table-layout": tableLayout }, null, 2) + "\n",
  )
  for (const [name, said] of Object.entries(heard)) {
    console.log(`  ${name}: ${said.length ? said.join(" | ") : "(nothing)"}`)
  }
  // Where the table cells landed on the device: whether every column lined
  // up, which only a real layout engine can say (`CensusWalk.tsx`).
  if (tableLayout === null) {
    console.log("::warning::the census table reported no layout")
  } else {
    console.log(`  table layout: ${tableLayout}`)
    if (!/^table aligned\b/.test(tableLayout)) {
      console.log(`::warning::the census table columns did not line up on the device: ${tableLayout}`)
    }
  }
  // Decision 016 rests on this: a link inside text is a span, and TalkBack
  // should say the paragraph holds one. Reported, not gated, until a person
  // has read the first run.
  const linkSpeech = heard["paragraph-link"]
  if (linkSpeech === undefined) {
    console.log("::warning::the census walk did not reach the paragraph with a link")
  } else if (!linkSpeech.some((said) => /\blinks?\b/i.test(said))) {
    console.log("::warning::TalkBack did not mention a link in the paragraph that holds one (decision 016)")
  }
  // #1643: after `scrollToLine` moves a 4000-line windowed CodeBlock, the
  // line it jumped to should be what TalkBack reads -- a line in the new
  // viewport, focused and read. Reported, not gated, like the rest.
  for (const [step, entry] of [["code-first", 1], ["code-deep", 2500], ["code-last", 4000]]) {
    const said = heard[step]
    if (said === undefined) {
      console.log(`::warning::the census walk did not reach ${step}`)
    } else if (!said.some((text) => new RegExp(`\\bEntry ${entry}\\b`).test(text))) {
      console.log(`::warning::TalkBack did not read Entry ${entry} after scrollToLine (${step}, #1643)`)
    }
  }
  // #525: a table that scrolls has a shape Android can be told, so TalkBack
  // should say it on entering, then the row and the column of a cell in it.
  for (const [step, expected] of [
    ["scroll-table-header", /In grid Orders, 3 rows, 2 columns/i],
    ["scroll-table-cell", /Row 3\b.*Total/i],
  ]) {
    const said = (heard[step] ?? []).join(" | ")
    if (!expected.test(said)) console.log(`::warning::TalkBack did not say ${expected} at ${step} (#525)`)
  }
  if (Object.keys(heard).length === 0) console.log("::warning::the census walk logged no steps")
' "$census_since" || echo "::warning::could not read the census walk"

# #3246: TalkBack accessibility focus across live list updates, paired with
# `android-smoke.sh`'s input-focus probe. Each step logs `[hozo-live-focus-tb]`
# and utterances are bucketed by logcat timestamp into `talkback-live-focus.json`.
echo "live TalkBack focus probe (#3246):"
live_tb_since="$(adb shell date +%s | tr -d '\r')"
adb shell am start -a android.intent.action.VIEW -d "hozonativedemo://live-focus-talkback" "$package" > /dev/null 2>&1 || true
live_tb_done=
for _ in $(seq 1 35); do
  if adb logcat -d -v raw -s ReactNativeJS:I | tr -d '\r' | grep -q '\[hozo-live-focus-tb\] done'; then
    live_tb_done=1
    break
  fi
  sleep 2
done
[ -n "$live_tb_done" ] || echo "::warning::live TalkBack focus probe did not finish within 70 s"
adb logcat -d -v epoch -s ReactNativeJS:I HozoSpeech:I | tr -d '\r' | node --eval '
  const fs = require("node:fs")
  const since = Number(process.argv[1])
  const heard = {}
  let current = null
  for (const line of fs.readFileSync(0, "utf8").split("\n")) {
    const match = /^\s*(\d+\.\d+)\s+\d+\s+\d+\s+[A-Z]\s+(\S+?)\s*:\s?(.*)$/.exec(line)
    if (!match || Number(match[1]) < since) continue
    const [, , tag, text] = match
    const marker = /\[hozo-live-focus-tb\] (\S+)/.exec(text)
    if (tag === "ReactNativeJS" && marker) {
      current = marker[1] === "done" ? null : marker[1]
      if (current) heard[current] = heard[current] ?? []
    } else if (tag === "HozoSpeech" && current) {
      heard[current].push(text.trim())
    }
  }
  fs.writeFileSync("talkback-live-focus.json", JSON.stringify(heard, null, 2) + "\n")
  for (const [name, said] of Object.entries(heard)) {
    console.log(`  ${name}: ${said.length ? said.join(" | ") : "(nothing)"}`)
  }
  if (Object.keys(heard).length === 0) console.log("::warning::live TalkBack focus probe logged no steps")
' "$live_tb_since" || echo "::warning::could not read live TalkBack focus probe"

echo "ok"
