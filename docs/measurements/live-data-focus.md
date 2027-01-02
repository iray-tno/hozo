# Focus predictability across live data updates (#3246)

This note records before/after evidence across three separate focus layers—Web
keyboard focus, Android input focus, and Android TalkBack screen-reader
focus—when live updates arrive while a user is interacting with keyed data.

## Contract

1. **Stable identity**:
   - `DataGrid` identifies rows by `resolveRowKey(row, index, getRowKey)` (`row.id`
     when present, falling back to `row-${index}`) for both the active roving
     cell (`tabindex="0"`) and any open cell editor.
   - `github-dashboard` `Inbox` identifies cards by `row.number` (issue/PR number).
2. **Deterministic fallback when the focused item disappears**:
   - Remaining items exist: focus moves to the item now occupying
     `Math.min(previousIndex, nextLength - 1)` (the next sibling at the same
     slot, or the previous sibling when the last item was removed), preserving
     the active column in `DataGrid` and targeting the card's primary link in
     `github-dashboard`.
   - Results become empty: focus moves to a persistent toolbar control
     (`Copy TSV` in `DataGrid`, `Refresh` in `github-dashboard`).
3. **When no focus move is allowed**:
   - If focus is still inside the container on a surviving element after commit
     (for example, an insert before focus or sibling reorder), do not call
     `.focus()` or `moveAccessibilityFocus()` again.
   - If focus is already on a real control outside the list/grid (for example,
     `Copy TSV`, `Open repository`, `External filter`, or `Refresh list`),
     never steal focus when data replaces or empties.
4. **Announcements are counted separately from focus changes**:
   - Focus preservation and fallback never emit synthetic status announcements.
   - `DataGrid` emits `0` live-region updates on prop-driven row changes.
   - `github-dashboard` emits exactly `2` status updates per refresh cycle
     (`Loading…`, then `<N> of <N> pull requests · latest 100 PR workflow runs`),
     with zero duplicate announcements.
   - On Android TalkBack, replacing a list while focus is on `Refresh list`
     announces the polite live region (`"1 item"`) once without stealing focus.

No global focus manager was introduced: concrete consumers apply these local
rules directly using refs, and platform-specific defects are tracked separately.

## Web keyboard focus: before vs after

Measured in headless Chromium (Playwright) against baseline `main` (`8548682fd`)
and after the fixes landed in `#3255` (`packages/ui/src/data-grid.tsx` and
`examples/github-dashboard/src/App.tsx`). Automated checks live in
[ui-viewers.test.mjs](../../examples/storybook-demo/scripts/ui-viewers.test.mjs)
and [live-focus.test.mjs](../../examples/github-dashboard/scripts/live-focus.test.mjs).

### `DataGrid` (`packages/ui/src/data-grid.tsx`)

| Scenario | Before (`8548682fd`) | After (`#3255`) | Live-region announcements |
| --- | --- | --- | --- |
| Insert before focus (`[a,b] → [z,a,b]`, focus on `b`) | DOM focus stayed on `Row 3 Count: 2`, but `tabindex="0"` moved to `Row 2 Count: 1` (`a`) and `ArrowRight` jumped to unrelated row `a` (`Row 2 Kind: a`) | Focus and `tabindex="0"` stay on `Row 3 Count: 2`; `ArrowRight` moves to `Row 3 Kind: b` | `0` |
| Reorder, sibling moves (`[a,b,c] → [c,a,b]`, focus on `b`) | `tabindex="0"` moved to `Row 2 Count: 1` (`a`) and `ArrowRight` jumped to `Row 2 Kind: a` | Focus and `tabindex="0"` stay on `Row 3 Count: 2`; `ArrowRight` moves to `Row 3 Kind: b` | `0` |
| Reorder, focused row moves (`[a,b,c] → [b,c,a]`, focus on `b`) | `tabindex="0"` moved to `Row 2 Count: 3` (`c`) and `ArrowRight` jumped to `Row 2 Kind: a` | Focus and `tabindex="0"` follow `b` to `Row 1 Count: 2`; `ArrowRight` moves to `Row 1 Kind: b` | `0` |
| Remove focused middle row (`[a,b,c] → [a,c]`, focus on `b`) | Focus dropped to `document.body` | Focus restored to `Row 2 Count: 3` (`c`) | `0` |
| Remove focused last row (`[a,c] → [a]`, focus on `c`) | Focus dropped to `document.body` | Focus restored to `Row 1 Count: 1` (`a`) | `0` |
| Empty results (`[a,b] → []`, focus on `a`) | Focus dropped to `document.body` | Focus restored to `Copy TSV` | `0` |
| Replacement after user moved to `Copy TSV` (`[a,b] → [c]`, `[]`) | Stayed on `Copy TSV` | Stayed on `Copy TSV` (no focus stolen) | `0` |
| Insert before an open cell editor (`[a,b] → [z,a,b]`, editing `b`) | Editor shifted onto `a` (index-keyed) | Editor stays on `b` (`Edit row 2 Count`), `Escape` returns to `b` | `0` |

### `github-dashboard` (`examples/github-dashboard/src/App.tsx`)

| Scenario | Before (`8548682fd`) | After (`#3255`) | Live-region announcements |
| --- | --- | --- | --- |
| Insert before focus (`[#1,#2] → [#0,#1,#2]`, focus on `#2`) | Stayed on `PR Two` | Stayed on `PR Two` | `2` (`Loading…`, `3 of 3 …`) |
| Reorder, sibling moves (`[#1,#2,#3] → [#3,#1,#2]`, focus on `#2`) | Stayed on `PR Two` | Stayed on `PR Two` | `2` (`Loading…`, `3 of 3 …`) |
| Reorder, focused item moves (`[#1,#2,#3] → [#2,#3,#1]`, focus on `#2`) | Stayed on `PR Two` | Stayed on `PR Two` | `2` (`Loading…`, `3 of 3 …`) |
| Remove focused middle PR (`[#1,#2,#3] → [#1,#3]`, focus on `#2`) | Focus dropped to `document.body` | Focus restored to `PR Three` | `2` (`Loading…`, `2 of 2 …`) |
| Remove focused last PR (`[#1,#2] → [#1]`, focus on `#2`) | Focus dropped to `document.body` | Focus restored to `PR One` | `2` (`Loading…`, `1 of 1 …`) |
| Empty results (`[#1,#2] → []`, focus on `#1`) | Focus dropped to `document.body` | Focus restored to `Refresh` | `2` (`Loading…`, `0 of 0 …`) |
| Replacement after user moved to `Open repository` (`[#1,#2] → [#9]`) | Stayed on `Open repository` | Stayed on `Open repository` (no focus stolen) | `2` (`Loading…`, `1 of 1 …`) |

## Android input focus: before vs after

Measured on the CI Android emulator in
[native run 52947973900](https://github.com/iray-tno/hozo/actions/runs/52947973900/job/163930229336)
(`0e8bb6bb6`, API 34 Pixel 6 emulator, `android-boot/android-live-focus-input.json`)
via [LiveFocusProbe.tsx](../../examples/native-demo/LiveFocusProbe.tsx)
(`hozonativedemo://live-focus-input`, driven by
[android-smoke.sh](../../examples/native-demo/scripts/android-smoke.sh)).
Focus was read directly from React Native's host `TextInput.isFocused()`.

| Scenario | Before focus | After focus (no recovery) | After focus (with deterministic fallback) |
| --- | --- | --- | --- |
| Insert before focus (`[a,b] → [z,a,b]`) | `b` | `b` (preserved by keyed `TextInput`) | — |
| Reorder, sibling moves (`[a,b,c] → [c,a,b]`) | `b` | `b` (preserved) | — |
| Reorder, focused row moves (`[a,b,c] → [b,c,a]`) | `b` | **`external`** (Android `ViewGroup` detachment transferred focus to the earlier `External filter` input) | `b` (taken back from the blur, `#3262`) |
| The same move while focus is on `External filter` | `external` | — | `external` (no focus stolen) |
| The same move, then a person goes to `External filter` | `b` | — | `external` (no second move back) |
| Remove focused middle row (`[a,b,c] → [a,c]`) | `b` | `none` (focus lost) | `c` (restored via post-commit `.focus()`) |
| Empty results (`[a,b] → []`) | `a` | `none` (focus lost) | `external` (`External filter`, restored via `.focus()`) |
| Replacement while focus is on `External filter` (`[a,b] → [d]`) | `external` | `external` (no focus stolen) | `external` (no focus move issued) |

## Android TalkBack screen-reader focus: before vs after

Measured on the CI Android TalkBack emulator in
[native run 52947973900](https://github.com/iray-tno/hozo/actions/runs/52947973900/job/163930229130)
(`0e8bb6bb6`, API 36 Pixel 6 emulator with TalkBack + `HozoSpeech`,
`talkback-speech-1/talkback-live-focus.json`) via
[LiveFocusProbe.tsx](../../examples/native-demo/LiveFocusProbe.tsx)
(`hozonativedemo://live-focus-talkback`, driven by
[android-talkback.sh](../../examples/native-demo/scripts/android-talkback.sh)).

| Step | Action | `HozoSpeech` utterances | Result |
| --- | --- | --- | --- |
| `focus-b-initial` | Move TalkBack focus to `Row B` | `Row B` \| `Row B` \| `Button` \| `Double-tap to activate` | TalkBack landed on `Row B` |
| `insert-before-focus` | Prepend `Row Z` (`[a,b,c] → [z,a,b,c]`), no focus move | *(nothing — 0 utterances)* | Stayed on `Row B`; no jump to unrelated row, no duplicate announcement |
| `reorder-focused-moves` | Move `Row B` to front (`[z,a,b,c] → [b,c,z,a]`), no focus move | `Row B` \| `Button` \| `Double-tap to activate` | Stayed on `Row B` (re-read due to Android view move, did not jump to another row) |
| `remove-focused-before` | Remove `Row B` (`[b,c,z,a] → [c,z,a]`) **without** fallback | `Live TalkBack focus probe` | **Before (baseline)**: TalkBack jumped back to the top screen heading |
| `remove-focused-after` | Reset to `Row B`, remove `Row B` (`[a,b,c] → [a,c]`) **with** `moveAccessibilityFocus(c)` | `Row C` \| `Row C` \| `Button` \| `Double-tap to activate` | **After**: TalkBack moved deterministically to next item `Row C` |
| `empty-after` | Empty list (`[a,c] → []`) **with** `moveAccessibilityFocus(refresh)` | `Refresh list` \| `Refresh list` \| `Button` \| `Double-tap to activate` | **After**: TalkBack moved deterministically to `Refresh list` |
| `replace-while-elsewhere` | While on `Refresh list`, replace rows with `[Row D]` and set live region `"1 item"`, no focus move | `1 item` \| `Refresh list` \| `Button` \| `Double-tap to activate` | Live region announced `"1 item"` once (0 duplicates); TalkBack did not steal focus to `Row D` |

## Remaining platform gaps and follow-up defects

- **Android `TextInput` focus jump when a focused row moves during reorder (`#3262`)**:
  Fixed for `DataGrid`'s cell editor. Android detaches the moved `EditText` and
  gives its focus to an earlier field, and React Native ignores `focus()` until
  the blur tells it so. The grid therefore takes the focus back from that blur,
  once. The three `kept-reorder-*` steps of [native run 53089269778](https://github.com/iray-tno/hozo/actions/runs/53089269778)
  measure it in plain rows, not in a whole `DataGrid`. Any other Native list
  that edits rows while they reorder still needs the same.
- **Native TalkBack cursor observation**: React Native's `onFocus`/`onBlur`
  callbacks observe hardware/IME input focus, not TalkBack's swipe-exploration
  cursor. Until React Native exposes accessibility-focus tracking on views (or
  a Native module reports which view holds `ACCESSIBILITY_FOCUSED`), an app can
  only call `moveAccessibilityFocus` (`packages/behaviors/src/accessibility-focus.native.ts`)
  when the user triggered the mutation through a known control—not on passive
  background refreshes where the app does not know which row TalkBack is
  reading.
- **Physical iOS VoiceOver**: Not run in CI or on a simulator; tracked
  separately with physical-device screen-reader checks in `#2897`.
