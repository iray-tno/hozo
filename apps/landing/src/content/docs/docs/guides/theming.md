---
title: "Theming and dark mode"
description: "Change the colours and corners of @hozo/ui, add your own colours with a dark version, and let people choose light or dark."
sidebar:
  order: 2.5
---

A theme is a set of tokens in the stylesheet Hozo reads: the file you named in
the `css` option. Change a token there, and every component that uses it
changes, on the Web and on React Native.

To start from a finished palette instead of picking tokens one by one, browse
the [theme gallery](../theme-gallery/) — six copyable themes audited for
contrast in both light and dark schemes.

## Change the look of `@hozo/ui`

Import the package's theme, then write your own values below it:

```css title="src/theme.css"
@import "tailwindcss";
@import "@hozo/ui/theme.css";

@theme {
  /* The accent: primary buttons, checked boxes, the selected tab. */
  --color-hozo-accent: var(--color-emerald-700);
  --color-hozo-accent--dark: var(--color-emerald-400);
  --color-hozo-accent-hover: var(--color-emerald-800);
  --color-hozo-accent-hover--dark: var(--color-emerald-300);

  /* Squarer buttons and fields. */
  --radius-hozo-control: 4px;
}
```

Each colour is two tokens: the light value, and the same name with `--dark`.
Set both. If you set only the light one, the dark scheme keeps the old colour.

The accent family has more members, which are worth changing together:

| Token | Where it shows |
| --- | --- |
| `accent`, `accent-hover` | A filled control, and the same under the pointer |
| `on-accent` | Text and icons on top of `accent` |
| `accent-subtle` | A light tint, such as a chosen row |
| `accent-text` | The accent used for words |
| `focus` | The ring around the focused control |

[Component props and tokens](../../reference/components/#semantic-tokens-hozouithemecss)
lists every token. The defaults keep text at a contrast of 4.5:1 or more in both
schemes. Hozo does not check the colours you choose, so check them yourself.

## Add your own colours

A token of yours works the same way. Its dark version needs no `dark:` in your
components:

```css
@theme {
  --color-brand: oklch(62% 0.19 258);
  --color-brand--dark: oklch(78% 0.13 258);
}
```

```tsx
<Text className="text-brand">Light or dark, one class</Text>
```

`--dark` is Hozo's own convention. If `@tailwindcss/vite` or
`@tailwindcss/postcss` also builds some of your classes, those classes always
use the light value; write `dark:` for them.

To change something other than a colour in the dark, use Tailwind's `dark:`
variant, as in `dark:font-bold`.

## Let people choose light or dark

With nothing set up, both platforms follow the system. To add a choice, the
Web needs a selector to switch on. Declare Tailwind's `dark` variant in the
same stylesheet:

```css
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
```

Hozo then uses that selector for `dark:` and for every `--dark` token, instead
of the system's setting. So something has to set `data-theme`, and following
the system becomes one of the choices:

```ts title="src/apply-theme.ts"
export type Theme = 'light' | 'dark' | 'system'

export function applyTheme(theme: Theme) {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  const root = document.documentElement
  root.dataset.theme = dark ? 'dark' : 'light'
  // The browser's own parts: scrollbars, and the list of a native select.
  root.style.colorScheme = dark ? 'dark' : 'light'
}
```

React Native needs no selector. It keeps following the system until the app
says otherwise:

```ts title="src/apply-theme.native.ts"
import { Appearance } from 'react-native'

export type Theme = 'light' | 'dark' | 'system'

export function applyTheme(theme: Theme) {
  Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme)
}
```

Both files export the same function, so the control is written once:

```tsx title="src/ThemePicker.tsx"
import { SegmentedControl } from '@hozo/ui'
import { useState } from 'react'

import { applyTheme, type Theme } from './apply-theme'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>('system')
  return (
    <SegmentedControl
      accessibilityLabel="Theme"
      options={THEMES}
      value={theme}
      onValueChange={(next) => {
        setTheme(next)
        applyTheme(next)
      }}
    />
  )
}
```

Three things are left to your app:

- **Remember the choice**, for example in `localStorage` on the Web.
- **Apply it before the first paint.** On the Web, set `data-theme` from a small
  inline script in the page's `<head>`. Setting it after React starts shows the
  light page for a moment first.
- **Follow a change while the page is open.** On the Web, a page set to System
  hears one from
  `matchMedia('(prefers-color-scheme: dark)').addEventListener('change', …)`.

## What a theme cannot do

- **React Native has one light and one dark theme per build.** Tokens become
  plain values there. On the Web a colour stays a custom property, so CSS you
  write can also change it for one part of a page.
- **A component does not take a theme as a prop.** To change one place, pass
  `className`; see [Components](../../components/).
