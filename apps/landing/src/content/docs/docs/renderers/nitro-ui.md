---
title: "NitroUI (@hozo/nitro-ui)"
description: "Experimental: compile Hozo components to NitroUI host views at build time. Emits no accessibility props yet."
sidebar:
  order: 2
  badge:
    text: Experimental
    variant: caution
---

`@hozo/nitro-ui` compiles Hozo components to
[NitroUI](https://github.com/margelo/nitro-ui) host views at build time,
instead of React Native's views. It does three things:

- Tailwind classes on `@hozo/core` primitives become NitroUI's `layout`,
  `style` and `Text` props.
- `dark:` and safe-area values become `useColorScheme()` and
  `useSafeAreaInsets()`.
- `onPress` becomes a `TapGestureRecognizer`.

> **Not usable by screen-reader users yet.** `nitro-ui-renderer` 0.4.0 has no
> accessibility props, so this plugin emits none, and it warns on every
> element that loses some. The API proposed upstream
> ([margelo/nitro-ui#838](https://github.com/margelo/nitro-ui/issues/838)) can
> be emitted with `accessibility: 'proposed'`, for trying it on a build of
> that proposal. Use the [Metro integration](../../getting-started/metro/)
> for an app people use.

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
- **Classes NitroUI has no prop for.** These include `grid`, one-sided
  borders, logical spacing, `italic`, `underline` and `hover:`. Each one is a
  build-time warning with the file and line, and is left out of the output.
- **Primitives NitroUI has no host for**, such as `Modal`, `Svg` and charts.
  They are left as written and reported.
- **A project theme.** Classes resolve against Tailwind's default theme.

`failOnError: true` stops the build at the first error.

What was measured, and what each gap waits on upstream, is in the
[NitroUI spike measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/nitro-ui-spike.md)
and [#2619](https://github.com/iray-tno/hozo/issues/2619).
