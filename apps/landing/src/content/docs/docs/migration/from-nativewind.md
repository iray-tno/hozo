---
title: "Coming from NativeWind"
description: "Replace NativeWind with Hozo in an Expo or React Native app: the setup, the theme, and the classes that are written differently."
sidebar:
  order: 0.5
  label: "From NativeWind"
---

Your screens can stay as they are. Hozo reads the same `className` on React
Native's components, and most Tailwind classes mean the same. The setup is what
changes.

What you gain: styles are worked out when the app is built rather than while it
runs, the Web build is HTML and CSS without `react-native-web` around your own
components, and `@hozo/ui` has components for both.

## Before you start

- **React Native 0.87 or later** (Expo SDK 58). NativeWind 4 projects are often
  on an older one. Upgrade first, with NativeWind still in place.
- **Tailwind 4.** NativeWind 4 uses Tailwind 3, whose settings are in a
  JavaScript file. Hozo reads them from CSS.

## 1. Change the setup

```sh
npm uninstall nativewind
npm install @hozo/core @hozo/rn-compat
npm install --save-dev @hozo/metro @hozo/compiler tailwindcss@4
```

In `metro.config.js`, `withHozo` replaces `withNativeWind`:

```js title="metro.config.js"
const { getDefaultConfig } = require('expo/metro-config')
const { withHozo } = require('@hozo/metro/config')

module.exports = withHozo(getDefaultConfig(__dirname), {
  css: 'global.css',
  unloweredReactNativeJsx: 'warn',
})
```

The last option makes the Web build turn components such as `TouchableOpacity`
into HTML too. Without it, those keep `react-native-web`'s version, which
ignores `className`.

In `babel.config.js`, take out `nativewind/babel` and the `jsxImportSource`
option:

```js title="babel.config.js"
module.exports = {
  presets: ['babel-preset-expo'],
}
```

Then delete `nativewind-env.d.ts`, and the `import '../global.css'` in your
layout: Hozo reads the file itself.

## 2. Move the theme into CSS

What was in `tailwind.config.js` goes in the stylesheet, and the JavaScript
file can be deleted:

```css title="global.css"
@import "tailwindcss";

@theme {
  --color-brand: #4f46e5;
  --radius-card: 20px;
}
```

If your colours are variables in `:root` and `.dark`, as in projects that
follow shadcn/ui, leave those blocks and point the theme at them, as
[that guide shows](../from-shadcn/). They replace NativeWind's `vars()`.

Start Metro with an empty cache, `npx expo start --clear`, and look at each
screen.

## 3. Fix the types

NativeWind added `className` to React Native's own types. Take the components
from `@hozo/core` instead, which has it:

```tsx
import { Image, Pressable, ScrollView, Text, TextInput, View } from '@hozo/core'
```

They are the same components on a device. For `TouchableOpacity`, use
`Pressable` with `active:opacity-80`.

## What is written differently

| NativeWind | Hozo |
| --- | --- |
| `border-hairline`, `elevation-4` | `border`, and `shadow-md`. |
| `useColorScheme()` from `nativewind` | `useColorScheme()` from `react-native`. To set it, `Appearance.setColorScheme()`; see [Theming and dark mode](../../guides/theming/). |
| `cssInterop`, `remapProps` | None. Give another library's component `style`, or put it in a `View` that has the classes. |

`ios:`, `android:`, `native:` and `web:` work as they do in NativeWind; see
[Code for one platform](../../guides/platforms/). So do `p-safe`,
`pt-safe-or-4`, `pt-safe-offset-4` and the other
[safe-area classes](../../guides/tailwind/#safe-areas). One differs: in a
right-to-left layout `ps-safe` is the inset on the right, where the line starts,
and NativeWind's stays the left one.

Hozo does not warn about `border-hairline` and `elevation-4`. Search your
project for them.

## Warnings you may see

Classes kept in an object, as many NativeWind projects do, are looked up while
the app runs. They work, but `active:` and `md:` in them do not, and Hozo prints
`DYNAMIC_CLASS_NAME_NOT_RESOLVED`:

```tsx
const styles = { button: 'rounded-xl bg-brand p-4 active:opacity-80' }

<Pressable className={styles.button} />
```

Write the classes in the `className`, or in a constant of their own:

```tsx
const button = 'rounded-xl bg-brand p-4 active:opacity-80'

<Pressable className={button} />
```

[How styles are resolved](../../guides/styles/) has the rest of the rules, and
[`hozo dry-fit`](../migration-audit/) lists every such place in a project.
