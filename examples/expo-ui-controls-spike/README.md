# `@hozo/example-expo-ui-controls-spike`

Track A-2 verification and measurement harness for `#2529`: selective platform-native
controls (`Switch`, `Slider`, `DatePicker`, `BottomSheet`, `Menu`, `NativeSelect`)
plugged into real `@hozo/patterns`, `@hozo/form`, and `@hozo/ui` components through
`HozoNativeControlsProvider` against verbatim `@expo/ui@58.2.1` TypeScript contracts.

## Commands

```sh
pnpm --filter @hozo/example-expo-ui-controls-spike test
pnpm --filter @hozo/example-expo-ui-controls-spike measure
```

## What is verified

1. **Real Hozo controls, four ways (`src/booking-settings-screen.tsx`)**: one
   Redux-backed screen using `@hozo/core` Yoga layout + `@hozo/ui` controls renders
   cleanly as Web HTML/ARIA, Default React Native (`0` native `<Host>` boundaries),
   iOS `@expo/ui/swift-ui`, and Android `@expo/ui/jetpack-compose`.
2. **Exact `@expo/ui@58.2.1` contract conformance (`src/contracts/`)**: strict
   `tsc --noEmit` verifies every iOS and Android adapter call against verbatim
   published `@expo/ui@58.2.1` declarations with zero external dependency added to
   `pnpm-lock.yaml`.
3. **Accessibility and graceful fallback guarantees (`scripts/check-controls.test.mjs`)**:
   proves Decision 005 trigger preservation on `DatePicker` & `NativeSelect`, TalkBack
   merged `toggleable` rows on Android `Switch`, automatic `null` fallback on iOS
   vertical `Slider`, Android custom `valueText` `Slider`, custom `renderDay`
   `DatePicker`, and non-string JSX `Switch` children.
4. **Measurement report (`scripts/measure-controls.mjs`)**: records per-control parity,
   `<Host>` / `<RNHostView>` boundary counts, fallback triggers, and render overhead.

See [`docs/measurements/expo-ui-controls-spike.md`](../../docs/measurements/expo-ui-controls-spike.md)
for the recorded measurement report and verdict.
