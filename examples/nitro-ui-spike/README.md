# NitroUI v0.4.0 Lowering Spike (`#2532`)

Experimental harness measuring how cleanly `hozo_ir` lowers to
[`margelo/nitro-ui`](https://github.com/margelo/nitro-ui) (`nitro-ui-renderer@0.4.0`),
verified without adding alpha/nightly native dependencies to the Hozo workspace lockfile.

## What is in this directory

- [`src/nitro-ui-contract.ts`](src/nitro-ui-contract.ts) — TypeScript surface extracted from
  `nitro-ui-renderer@0.4.0` (`LayoutStyleProps`, `StyleProps`, `TextProps`, `TextInputProps`,
  `ImageProps`, `ScrollViewProps`, `TapGestureRecognizer`, `useColorScheme`, `useSafeAreaInsets`),
  paired with a mock React host runtime for Node execution.
- The Rolldown plugin itself is now [`@hozo/nitro-ui`](../../packages/nitro-ui/README.md) (#2611).
  These checks run it with `accessibility: 'proposed'`, because the contract types that proposal.
- [`src/sample-screen.tsx`](src/sample-screen.tsx) — representative Hozo screen exercising
  Flexbox layout, packed `0xRRGGBBAA` colours, dark mode, safe-area insets, `LinearGradientBackground`,
  native `boxShadow`, `maskedCorners`, flat transforms, `Text` top-level props, `Image`,
  `TextInput`, and `Button` (`TapGestureRecognizer`).
- [`scripts/check-nitro-ui.test.mjs`](scripts/check-nitro-ui.test.mjs) — 3-way compile check
  (Web / React Native / NitroUI), real `tsc --noEmit` verification against the v0.4.0 contract,
  live mock runtime execution, and explicit refusal tests.
- [`scripts/measure-catalog.mjs`](scripts/measure-catalog.mjs) — measures the full Tailwind
  `getClassList()` catalog against `compileNitroUi`, checks `silent === 0`, and bulk type-checks
  every covered output with `tsc`.

## Running

```sh
pnpm --filter @hozo/example-nitro-ui-spike test
pnpm --filter @hozo/example-nitro-ui-spike measure
```

See [`docs/measurements/nitro-ui-spike.md`](../../docs/measurements/nitro-ui-spike.md) for the
recorded numbers and Go/Wait/No-Go verdict.
