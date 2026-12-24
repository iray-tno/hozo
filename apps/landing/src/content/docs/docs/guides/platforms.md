---
title: "Code for one platform"
description: "Change a class, a value or a whole component on iOS, Android or the Web only."
sidebar:
  order: 4.6
---

One component runs on the Web, iOS and Android. Where they should differ, take
the smallest of these that does it.

| What differs | Use |
| --- | --- |
| A style | `ios:` `android:` `native:` `web:` in the class list |
| A value, or whether something runs | `Platform` from `@hozo/rn-compat` |
| The whole component, or a library only one platform has | A `.native.tsx` file |

## A style

```tsx
<View className="p-4 ios:pt-6 android:pt-2 web:max-w-xl" />
```

| Variant | Applies on |
| --- | --- |
| `ios:` | iOS |
| `android:` | Android |
| `native:` | React Native, on any system |
| `web:` | the Web |

- They win over the same class without a variant, whichever is written first.
- They stack with the others, in any order: `web:md:p-8`, `dark:ios:bg-black`.
- `not-` turns one round: `not-ios:p-2` applies on Android and on the Web.
- A class for another platform is left out of the build, so `web:cursor-pointer`
  adds nothing to the app and causes no warning there. iOS and Android share one
  build, so `ios:` and `android:` are both in it and the device picks.

They are not Tailwind's own; [NativeWind](https://www.nativewind.dev/) has the
same four. A class list that something else compiles, such as Tailwind's own
Vite plugin on elements Hozo does not touch, needs them declared:

```css
@custom-variant web (@media all);
@custom-variant native (@media not all);
@custom-variant ios (@media not all);
@custom-variant android (@media not all);
```

## A value

```tsx
import { Platform } from '@hozo/rn-compat'

const hitSlop = Platform.OS === 'web' ? 0 : 8
const font = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace' })
```

On iOS and Android this is React Native's own `Platform`. On the Web, `OS` is
`'web'`, and it comes without `react-native-web`. Install
[`@hozo/rn-compat`](../../reference/rn-compat/) for it.

Do not choose a class with it. `className={Platform.OS === 'ios' ? 'pt-6' : 'pt-2'}`
works, and `pt-2 ios:pt-6` says the same without the import.

## A component

Put the React Native version beside the other one. Metro takes `.native.tsx` on
iOS and Android, and everything else takes the plain file:

```
map.tsx          the Web
map.native.tsx   iOS and Android
```

```tsx
import { Map } from './map'
```

Metro also reads `.ios.tsx` and `.android.tsx`, before `.native.tsx`. Give every
version the same props, because TypeScript checks only the plain file where the
component is used.
