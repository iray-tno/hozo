# Selective `@expo/ui@58.2.1` Native Controls Spike (`#2529` Track A-2)

Measured on `2026-12-23` against published [`@expo/ui@58.2.1`](https://www.npmjs.com/package/@expo/ui)
(`@expo/ui/swift-ui`, `@expo/ui/swift-ui/modifiers`, `@expo/ui/jetpack-compose`,
`@expo/ui/jetpack-compose/modifiers`, MIT) wired into real `@hozo/behaviors`, `@hozo/patterns`,
`@hozo/form`, and `@hozo/ui` controls on Hozo `main`.

## Verdict: **GO for the opt-in `HozoNativeControlsProvider` seam (Layer 1); READY to graduate `@hozo/expo-ui` after `#2805` + on-device sizing/AT verification**

Track A-1 ([`expo-ui-spike.md`](expo-ui-spike.md)) concluded **WAIT** on full-tree lowering because
`@expo/ui` covers only `16.4%` / `13.3%` of Tailwind classes, lacks Compose TalkBack `heading()`
semantics, forbids controlled `TextField` values, and lacks remote HTTP(S) `Image` loading on iOS.

**Track A-2 resolves every one of those blockers** by keeping React Native / Yoga for layout,
headings, typography, remote images, and controlled text inputs, while selectively delegating only
the six high-value platform controls (`Switch`, `Slider`, `DatePicker`, `BottomSheet`, `Menu`,
`NativeSelect`) through a Decision-006-compliant provider seam:

1. **Zero core dependency & Metro-safe opt-in (Decision 006):** `@hozo/behaviors`, `@hozo/patterns`,
   `@hozo/form`, `@hozo/ui`, and `@hozo/core` gain zero dependency and zero `require('@expo/ui/...')`.
   Apps opt in explicitly by wrapping their root in `<HozoNativeControlsProvider controls={...}>`.
   Unregistered apps render byte-identically to `main` (`0` `@expo/ui` `<Host>` boundaries).
2. **Web stays 100% pure semantic HTML/ARIA:** Even when wrapped in a `HozoNativeControlsProvider`
   whose renderers throw, Web SSR renders `<button role="switch">`, `role="slider"`,
   `<button aria-haspopup="dialog">`, `<select>`, and `<button>` menu triggers without invoking any
   native control renderer.
3. **Every accessibility & capability mismatch has an automatic `null` fallback:** Any renderer can
   return `null` to fall back transparently to Hozo's built-in accessible React Native control —
   preserving Decision 005 (`DatePicker` / `NativeSelect` value channel), TalkBack custom units
   (`Slider` `valueText`), vertical iOS sliders, custom `renderDay` calendars, non-string `Switch`
   JSX labels, strict sheet detents, and per-subtree opt-outs (`controls={{ slider: null }}`).
4. **Full React/Redux & Yoga coexistence:** On a realistic 6-control `@hozo/ui` booking screen
   (`BookingSettingsScreen`), outer layout stays Yoga `View`, `<Heading>` keeps its native React
   Native `accessibilityRole="header"` on both iOS and Android (eliminating Track A-1's Android
   TalkBack regression), and an external `useSyncExternalStore` Redux-style store drives every
   native control and `<RNHostView>` sheet child reactively.

## What was built and measured

- **Layer 1 — Opt-in provider seam (Decision 006 compliant):**
  - [`packages/behaviors/src/native-controls.ts`](../../packages/behaviors/src/native-controls.ts):
    platform-neutral `HozoNativeControlsProvider`, `useHozoNativeControls`,
    `mergeHozoNativeControls`, and typed control contracts (`HozoNativeSwitchProps`,
    `HozoNativeSliderProps`, `HozoNativeDatePickerProps`, `HozoNativeBottomSheetProps`,
    `HozoNativeMenuProps`, `HozoNativeSelectProps`).
  - Wired into the React Native halves only:
    - [`packages/patterns/src/toggle.native.tsx`](../../packages/patterns/src/toggle.native.tsx) (`HozoSwitch`)
    - [`packages/patterns/src/slider.native.tsx`](../../packages/patterns/src/slider.native.tsx) (`HozoSlider`)
    - [`packages/patterns/src/bottom-sheet.native.tsx`](../../packages/patterns/src/bottom-sheet.native.tsx) (`HozoBottomSheet`)
    - [`packages/patterns/src/menu.native.tsx`](../../packages/patterns/src/menu.native.tsx) (`HozoMenu`)
    - [`packages/form/src/date-picker.native.tsx`](../../packages/form/src/date-picker.native.tsx) (`HozoDatePicker`, with `hozoDefaultDayRenderer` marker on [`packages/ui/src/calendar-day.tsx`](../../packages/ui/src/calendar-day.tsx) so `@hozo/ui`'s `<DatePicker>` upgrades cleanly while custom caller `renderDay` still falls back)
    - [`packages/form/src/native-select.native.tsx`](../../packages/form/src/native-select.native.tsx) (`HozoNativeSelect`, keeping explicit `NativeSelectProvider` at highest priority)
  - Seam unit & live `.native.tsx` rendering tests:
    [`packages/behaviors/src/native-controls.test.ts`](../../packages/behaviors/src/native-controls.test.ts),
    [`packages/tailwind-conformance/src/native-controls-seam.test.ts`](../../packages/tailwind-conformance/src/native-controls-seam.test.ts)
- **Layer 2 — `@expo/ui@58.2.1` adapter & live verification harness:**
  [`examples/expo-ui-controls-spike/`](../../examples/expo-ui-controls-spike/README.md) (zero new
  external dependencies added to `pnpm-lock.yaml`)
  - Verbatim TypeScript contracts extracted from published `@expo/ui@58.2.1`
    (`src/contracts/{swift-ui,swift-ui-modifiers,jetpack-compose,jetpack-compose-modifiers}.ts`)
  - Selective iOS & Android adapters (`src/expo-ui-ios.tsx`, `src/expo-ui-android.tsx`,
    `src/expo-ui-controls.ts`, `src/date-utils.ts`)
  - Realistic 6-control `@hozo/ui` + Redux screen (`src/booking-settings-screen.tsx`, `src/store.ts`)
    executed live against real `.native.tsx` modules via Node `registerHooks` + `react-test-renderer`

## Measured numbers

Commands:
- `pnpm --filter @hozo/example-expo-ui-controls-spike test` (`7/7` passed + strict `tsc -p . --noEmit` clean)
- `pnpm --filter @hozo/example-expo-ui-controls-spike measure`

### 1. Boundary counts & JS reconciliation cost (`BookingSettingsScreen`, 200 warm iterations)

Each iteration mounts `BookingSettingsScreen` (all 6 `@hozo/ui` controls + Yoga layout + headings),
dispatches two Redux updates (`setCabinBudget`, `setNotifications`), and unmounts under
`react-test-renderer`:

| Arm | `<Host>` count (sheet closed / open) | `<RNHostView>` count (closed / open) | Host tree nodes (closed / open) | Mean JS render + 2 updates |
| --- | ---: | ---: | ---: | ---: |
| Default RN (no provider) | `0` / `0` | `0` / `0` | `19` / `28` | `0.045 ms` |
| iOS `@expo/ui/swift-ui` (selective) | `6` / `6` | `1` / `1` | `31` / `31` | `0.040 ms` |
| Android `@expo/ui/jetpack-compose` (selective) | `4` / `5` | `2` / `3` | `47` / `54` | `0.039 ms` |

Key architectural finding from the boundary count:
- **Android lazy-mounts modal hosts (`4` closed → `5` open, `+1` when `DatePickerDialog` opens):**
  Material 3 `DatePickerDialog` and `ModalBottomSheet` only mount a Compose `<Host>` while open
  (returning an empty `<Fragment />` when closed so `HozoBottomSheet` does not fall back to an idle
  RN `<Modal>`).
- **iOS keeps `BottomSheet(isPresented)` mounted (`6` closed / `6` open):** SwiftUI sheet
  presentation animates dismissal via `isPresented: true -> false`, so both the `BottomSheet` and
  modal `DatePicker` keep an idle `<Host>` (`UIHostingController`) mounted before first open. A
  future production `@hozo/expo-ui` package can lazy-mount iOS `BottomSheet` on first `open === true`
  to cut initial idle `UIHostingController` count on this screen from `6` to `4`.
- **JS reconciliation overhead is effectively zero** (`0.039–0.040 ms` vs `0.045 ms` baseline)
  because each control replaces a multi-view JS skin with a shallow native host element. Note this
  measures JS tree creation only, not native `UIHostingController` / `ComposeView` layout cost on
  hardware.

### 2. Six-control iOS vs Android parity & automatic fallback matrix (`@expo/ui@58.2.1`)

| Hozo control | iOS (`@expo/ui/swift-ui`) | Android (`@expo/ui/jetpack-compose`) | Automatic `null` fallback triggers | Accessibility & semantic notes |
| --- | --- | --- | --- | --- |
| `Switch` | `<Toggle isOn label onIsOnChange>` + `toggleStyle('switch')`, `disabled`, `accessibilityLabel`, `labelsHidden` | Standalone `<Switch>` when unlabelled; merged `<Row modifiers={[toggleable(..., { role: 'switch' })]}><Switch /><Text /></Row>` when labelled | Non-string JSX `children` (both platforms) | Merging Android `Row` + `toggleable` (omitting `onCheckedChange` on inner `Switch`, per `@expo/ui` docs) gives TalkBack one labelled switch row instead of two stops |
| `Slider` | `<Slider value min max step onValueChange onEditingChanged>` + `disabled`, `accessibilityLabel`, `accessibilityValue` | `<Slider>` (horizontal) & `<VerticalSlider>` (vertical) with `step -> steps` conversion (`computeComposeSliderSteps`) + `onValueChangeFinished` | iOS: `orientation="vertical"` (SwiftUI horizontal-only). Android: custom `valueText` when `strictSliderAccessibility` is `true` (default) | iOS maps `valueText(value)` natively to `accessibilityValue`; Android Compose `semantics()` lacks `stateDescription`, so default fallback protects TalkBack from hearing raw `%` instead of custom units (e.g. `"22°C"`) |
| `DatePicker` | Default `'modal'` mode: Decision-005 `renderTrigger()` + `<BottomSheet><DatePicker datePickerStyle('graphical') /></BottomSheet>`. Optional `'inline'` mode uses `datePickerStyle('compact')` when `value !== null` | Decision-005 `renderTrigger()` + `<DatePickerDialog initialDate selectableDates onDateSelected onDismissRequest />` | Custom caller `renderDay` on both platforms (`@hozo/ui`'s default `renderCalendarDay` is tagged `hozoDefaultDayRenderer: true` and upgrades cleanly) | Reusing `renderTrigger()` preserves Decision 005 (`accessibilityLabel` + `accessibilityValue={{ text }}`), `null` placeholders, and form button styling on both platforms |
| `BottomSheet` | `<BottomSheet isPresented onIsPresentedChange><Group modifiers={[presentationDetents, presentationDragIndicator, interactiveDismissDisabled]}><RNHostView matchContents /></Group></BottomSheet>` | `<ModalBottomSheet onDismissRequest skipPartiallyExpanded initialFullyExpanded showDragHandle properties><RNHostView matchContents /></ModalBottomSheet>` (returns `<Fragment />` while closed) | Android: custom fractional detents outside `{0.5, 1}` when `strictSheetDetents: true` | SwiftUI supports arbitrary fractional detents (`{ fraction }`); Material 3 `ModalBottomSheet` supports only partial (~50%) and full stops. `<RNHostView matchContents>` preserves full React/Yoga children inside both sheets |
| `Menu` | `<Menu label={string \| <RNHostView>{renderTrigger()}</RNHostView>}>` with `<Button>` items (uses `menuStyle('button')`, `buttonStyle('plain')`, `menuIndicator('hidden')` for custom triggers) | `<DropdownMenu expanded onDismissRequest>` with `<DropdownMenu.Trigger><RNHostView>{renderTrigger()}</RNHostView></DropdownMenu.Trigger>` and `<DropdownMenuItem>` items | None required for standard `HozoMenuItem` lists | Disabled items map cleanly to `disabled(true)` (iOS) and `enabled={false}` (Android) |
| `NativeSelect` | `<Picker selection onSelectionChange modifiers={[pickerStyle('menu')]}>` with `<Text modifiers={[tag(opt.value)]}>` | `<ExposedDropdownMenuBox expanded>` + `<Box modifiers={[menuAnchor('primaryNotEditable', !disabled)]}><RNHostView>{renderTrigger()}</RNHostView></Box>` + `<ExposedDropdownMenu>` | Explicit `<NativeSelectProvider presenter={...}>` always takes precedence over `HozoNativeControlsProvider.nativeSelect` | Unlocks native Material 3 dropdowns on Android (where RN core has no `ActionSheetIOS` equivalent) without losing `placeholder` clearing or disabled options |

## Not checked & graduation criteria for `@hozo/expo-ui`

- **Not checked on a physical device or simulator/emulator:** This spike ran against verbatim
  `@expo/ui@58.2.1` TypeScript declarations and mock host components in Node. Before promoting
  `examples/expo-ui-controls-spike/src/expo-ui-*.tsx` into a published `@hozo/expo-ui` package:
  1. Wait for `#2805` (Expo SDK 59 / React Native 0.89 in `examples/native-showcase`) to merge so
     `@expo/ui` can be wired into a real Expo app without fighting the SDK migration.
  2. Verify real Yoga ↔ `<Host matchContents>` / `<RNHostView matchContents>` sizing on iOS
     Simulator and Android Emulator (especially inside `BottomSheet` and `ExposedDropdownMenuBox`,
     and confirm `Switch` / `Slider` intrinsic height matches WCAG 24px/44px touch targets).
  3. Run VoiceOver (iOS) and TalkBack (Android) checks over the six upgraded controls — specifically
     confirming Android's merged `Row(toggleable)` `Switch` announcement, `DatePickerDialog` focus
     return, and `NativeSelect` combobox state.
  4. Apply lazy first-open mounting to iOS `BottomSheet` / modal `DatePicker` to avoid idle
     `UIHostingController` instances before the user opens a sheet.
