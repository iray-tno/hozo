# `@hozo/example-expo-ui-spike`

Experimental Track A measurement harness for [#2529](https://github.com/iray-tno/hozo/issues/2529), measuring `hozo_ir` lowering against the published `@expo/ui@58.2.0` TypeScript contracts (`@expo/ui/swift-ui` + `@expo/ui/swift-ui/modifiers` and `@expo/ui/jetpack-compose` + `@expo/ui/jetpack-compose/modifiers`).

- `pnpm --filter @hozo/example-expo-ui-spike test`: compiles `src/sample-screen.tsx` four ways (Web, React Native, SwiftUI, Jetpack Compose), verifies strict `tsc --noEmit` (including negative controls), and executes both native outputs live under `react-test-renderer` with a Redux-style external store (`useSyncExternalStore`) and a foreign React Native component bridged via `<RNHostView>`.
- `pnpm --filter @hozo/example-expo-ui-spike measure`: scans all 23,286 Tailwind v4.3.3 classes against both SwiftUI and Jetpack Compose, verifies `silent === 0` and bulk `tsc --noEmit` acceptance, and benchmarks compile latency.

See [`docs/measurements/expo-ui-spike.md`](../../docs/measurements/expo-ui-spike.md) for the recorded measurement report and verdict.
