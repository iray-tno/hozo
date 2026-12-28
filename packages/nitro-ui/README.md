# @hozo/nitro-ui

<!-- generated: package-stability -->
> **Experimental.** Its output is not usable by screen-reader users yet, because NitroUI has no accessibility props. Anything may change in any release. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

`nitro-ui-renderer@0.8.0` has no accessibility props, so this plugin emits
none, and warns on every element that loses some. The API proposed upstream
(margelo/nitro-ui#838) can be emitted with `accessibility: 'proposed'`, for
trying it on a build of that proposal.

Compiles Hozo components to [NitroUI](https://github.com/margelo/nitro-ui)
host views at build time. Tailwind classes on `@hozo/core` primitives become
NitroUI's `layout`, `style` and `Text` props; `dark:` and safe-area values
become `useColorScheme()` and `useSafeAreaInsets()`; `onPress` becomes a
`TapGestureRecognizer`.

```jsonc
// app.json
{
  "bundler": {
    "plugins": [["@hozo/nitro-ui", { "failOnError": false }]]
  }
}
```

```tsx
import { Text, View } from '@hozo/core'

export function Card() {
  return (
    <View className="flex-1 gap-3 rounded-xl bg-white p-4 dark:bg-slate-900">
      <Text className="text-lg font-bold text-slate-900 dark:text-white">Field notes</Text>
    </View>
  )
}
```

## What it does not do

- **Accessibility**, as above.
- **Classes NitroUI has no prop for** — `grid`, one-sided borders, logical
  spacing, `italic`, `underline`, `hover:` and others. Each is a warning at
  build time, with the file and line, and is left out of the output.
- **Primitives NitroUI has no host for** — `Modal`, `Svg` and charts among
  them. Those are left as written and reported.
- **A project theme.** Classes resolve against Tailwind's default theme.
- **Image loading.** Supply a bundled asset or an `ImageLoader`. A literal
  URL or other scalar literal produces a diagnostic and the image renders
  without a source. Hozo passes dynamic expressions through to `image` and
  cannot check whether they return a string.

`failOnError: true` stops the build on the first error instead.

What was measured, and what each gap is waiting for, is in
[`docs/measurements/nitro-ui-spike.md`](https://github.com/iray-tno/hozo/blob/main/docs/measurements/nitro-ui-spike.md).

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
