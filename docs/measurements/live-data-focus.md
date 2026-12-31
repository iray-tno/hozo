# Focus predictability across live data updates (#3246)

This note records before/after evidence on two real keyed consumers—`@hozo/ui`'s
`DataGrid` and the `examples/github-dashboard` `Inbox` list—when live updates
arrive while a user is interacting with the data.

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
   - If browser focus is still inside the container on a surviving element after
     commit (for example, an insert before focus or sibling reorder), do not
     call `.focus()` again.
   - If `document.activeElement` is a real control outside the list/grid (for
     example, `Copy TSV` or `Open repository`), never steal focus when data
     replaces or empties.
4. **Announcements are counted separately from focus changes**:
   - Focus preservation and fallback never emit synthetic status announcements.
   - `DataGrid` emits `0` live-region updates on prop-driven row changes.
   - `github-dashboard` emits exactly `2` status updates per refresh cycle
     (`Loading…`, then `<N> of <N> pull requests · latest 100 PR workflow runs`),
     with zero duplicate announcements.

No global focus manager was introduced: both consumers apply the same local
rules directly using component refs, leaving any shared abstraction until a
broader set of consumers requires one.

## Web keyboard focus: before vs after

Measured in headless Chromium (Playwright) against baseline `main` (`8548682fd`)
and after the fixes in `packages/ui/src/data-grid.tsx` and
`examples/github-dashboard/src/App.tsx`. Automated checks now live in
[ui-viewers.test.mjs](../../examples/storybook-demo/scripts/ui-viewers.test.mjs)
and [live-focus.test.mjs](../../examples/github-dashboard/scripts/live-focus.test.mjs).

### `DataGrid` (`packages/ui/src/data-grid.tsx`)

| Scenario | Before (`8548682fd`) | After | Live-region announcements |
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

| Scenario | Before (`8548682fd`) | After | Live-region announcements |
| --- | --- | --- | --- |
| Insert before focus (`[#1,#2] → [#0,#1,#2]`, focus on `#2`) | Stayed on `PR Two` | Stayed on `PR Two` | `2` (`Loading…`, `3 of 3 …`) |
| Reorder, sibling moves (`[#1,#2,#3] → [#3,#1,#2]`, focus on `#2`) | Stayed on `PR Two` | Stayed on `PR Two` | `2` (`Loading…`, `3 of 3 …`) |
| Reorder, focused item moves (`[#1,#2,#3] → [#2,#3,#1]`, focus on `#2`) | Stayed on `PR Two` | Stayed on `PR Two` | `2` (`Loading…`, `3 of 3 …`) |
| Remove focused middle PR (`[#1,#2,#3] → [#1,#3]`, focus on `#2`) | Focus dropped to `document.body` | Focus restored to `PR Three` | `2` (`Loading…`, `2 of 2 …`) |
| Remove focused last PR (`[#1,#2] → [#1]`, focus on `#2`) | Focus dropped to `document.body` | Focus restored to `PR One` | `2` (`Loading…`, `1 of 1 …`) |
| Empty results (`[#1,#2] → []`, focus on `#1`) | Focus dropped to `document.body` | Focus restored to `Refresh` | `2` (`Loading…`, `0 of 0 …`) |
| Replacement after user moved to `Open repository` (`[#1,#2] → [#9]`) | Stayed on `Open repository` | Stayed on `Open repository` (no focus stolen) | `2` (`Loading…`, `1 of 1 …`) |

## Android input focus, TalkBack focus, and physical VoiceOver status

These layers are tracked separately from Web keyboard focus because React Native
decouples hardware/IME input focus from screen-reader exploration focus:

- **Android input focus (named gap)**: Both `DataGrid` and `github-dashboard`
  type-check against React Native (`tsconfig.native.json` and Expo) and preserve
  keyed React identity (`rowKey` / `row.number`), so an active `TextInput` on a
  surviving row stays mounted across inserts/reorders. However, automated
  Android emulator input-focus recovery when a focused row unmounts or empties
  is **not yet measured**: the existing Android fixtures
  (`examples/native-demo/scripts/android-dashboard.py` and `android-talkback.sh`)
  do not mount `DataGrid` or `examples/github-dashboard`, and the DOM
  `document.activeElement` check in both components is Web-guarded (`'document' in globalThis`).
- **Android screen-reader / TalkBack focus (named gap)**: React Native `onFocus`
  and `onBlur` do not track TalkBack's accessibility cursor. Restoring TalkBack
  focus after a focused list item unmounts requires native accessibility-focus
  observation plus `moveAccessibilityFocus` (`packages/behaviors/src/accessibility-focus.native.ts`,
  also tracked for `Dialog` in `#484`), and requires a dedicated Android TalkBack
  live-update probe to measure before/after speech and cursor placement.
- **Physical iOS VoiceOver (physical device required)**: Not run in CI or on an
  emulator; requires physical-device verification alongside the other physical
  screen-reader checks in `#2897`.
