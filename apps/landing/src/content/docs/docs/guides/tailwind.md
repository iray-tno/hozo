---
title: "Tailwind CSS"
description: "How Hozo reads a Tailwind v4 stylesheet and compiles utilities to scoped CSS on the Web and StyleSheet objects on React Native."
sidebar:
  order: 2
---

Hozo's primary styling frontend is Tailwind CSS v4. You write standard utility classes on Hozo primitives (`View`, `Text`, `Pressable`, `Heading`, and the rest), and the Rust compiler lowers them at build time into scoped CSS rules on the Web and `StyleSheet` objects on iOS and Android.

## Reading your `@theme` through Tailwind's own resolver

Tailwind v4 defines design tokens in CSS — `@theme { --color-brand: oklch(62% 0.19 258); }` — alongside `@import`, `@plugin`, and cascade layers. Parsing that file with regexes or a hand-rolled CSS reader would disagree with Tailwind as soon as an `@import` chain or colour function was involved.

Instead, `@hozo/tailwind` runs your entry stylesheet through Tailwind's own resolver once per build and hands the resolved theme table to the compiler:

```css
/* src/theme.css */
@import "tailwindcss";
@import "@hozo/ui/theme.css";

@theme {
  --color-brand: oklch(62% 0.19 258);
  --radius-control: 10px;
}
```

```ts
// vite.config.ts
import { hozo } from '@hozo/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [hozo({ css: 'src/theme.css' })],
})
```

Three details of that resolution matter across platforms:

- **Colours come back in three forms:** the token name, the authored `oklch()` value, and a precomputed hex fallback. Web CSS emits the modern colour or CSS variable reference; React Native has no `oklch()` parser, so the Native backend receives the converted sRGB/hex value automatically.
- **Spacing stays a scale step, not frozen pixels:** `p-4` means four units of `--spacing`. Keeping the step until lowering means a project that changes `--spacing` moves its spacing scale as a unit rather than baking `0.25rem` into the theme loader.
- **Radius tokens resolve at compile time on both platforms:** overriding `--radius-lg: 10px` or defining `--radius-control: 10px` makes `rounded-lg`, `rounded-t-lg`, and `rounded-control` emit `10px` on Web and `borderRadius: 10` on React Native. Bare `rounded`, `rounded-none`, `rounded-full`, and arbitrary values such as `rounded-[8px]` keep their explicit meanings.

## Variants across Web and React Native

On the Web, variants compile to real CSS selectors and media queries (`:hover`, `:focus-visible`, `@media (min-width: 768px)`, `@media (prefers-color-scheme: dark)`).

`dark:` follows the OS unless your stylesheet declares its own `dark` variant. A site with a theme switch writes Tailwind's declaration, and Hozo compiles `dark:` and paired `--dark` tokens to that selector, as Tailwind does for the classes it generates:

```css
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
```

A selector with `&` for the element and a single at-rule are both read. React Native keeps following the OS (`useColorScheme()`); an app with its own switch sets it with `Appearance.setColorScheme`. [Theming and dark mode](../theming/) has a switch for both platforms.

On React Native there is no selector engine. A variant compiles where the
element, its props or the JSX around it supply the fact the selector would
have asked about:

| Variants | Driven on Native by |
| --- | --- |
| `hover:` `active:` `focus:` `focus-visible:` `focus-within:` | the state of `Pressable`, `Button`, `Link` and `TextInput`, and the style slots of `@hozo/patterns` and `@hozo/form` widgets |
| `disabled:` `enabled:`, `aria-*:`, `data-*:` | the `disabled` prop, `accessibilityState` and `data-*` props on the same element |
| `group-*:` `peer-*:` | an interactive ancestor marked `group`, or a sibling marked `peer` in the same component |
| `first:` `last:` `odd:` `even:` `nth-*:` `empty:` | the sibling position, read from the JSX at build time |
| `sm:`…`2xl:`, `min-*:` `max-*:`, `portrait:` `landscape:`, `@md:` and other container queries | the window size, or a container that measures itself |
| `dark:` `motion-safe:` `motion-reduce:` `contrast-more:` `rtl:` and others | the platform's settings, read at run time |
| `ios:` `android:` `native:` `web:` (not Tailwind's) | the platform; see [Code for one platform](../platforms/) |
| `before:` `after:` `marker:` `first-letter:` `backdrop:` | extra children the compiler writes into the JSX |

A component subscribes to the window size or the settings only when it uses
one of those variants. Where nothing on the platform can drive a variant
(`print:`, `visited:`, `forced-colors:`), the build says so rather than
dropping it. [RFC 021](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/021-tailwind-variants.md)
has the full table, and [decision 003](https://github.com/iray-tno/hozo/blob/main/docs/decisions/003-which-variants-hozo-compiles.md)
the rules behind it.

To read `focus-within:` from code rather than style with it, give the `View`,
`Fieldset` or other container `onFocusWithinChange`. It is called with `true`
when focus moves inside and `false` when focus leaves, and moving between two
fields inside does not call it. On React Native it counts the same focusable
descendants `focus-within:` does, so it hears the fields compiled in the same
file.

## Safe areas

A notch, a home indicator and a status bar cover part of the screen. These
classes keep content out from under them, on both platforms:

```tsx
<View className="flex-1 px-4 pt-safe pb-safe-or-4" />
```

| Class | Space |
| --- | --- |
| `pt-safe` | the inset at the top |
| `pt-safe-or-4` | the inset, and at least `4` |
| `pt-safe-offset-4` | the inset, and `4` more |

- They exist for padding, margin and offsets: `p` `px` `py` `pt` `pr` `pb`
  `pl` `ps` `pe`, the same with `m`, and `inset` `inset-x` `inset-y` `top`
  `right` `bottom` `left` `start` `end`.
- `ps-safe` is the inset on the side a line starts: the left one, and the right
  one in a right-to-left layout.
- `h-screen-safe`, `min-h-screen-safe` and `max-h-screen-safe` are the height of
  the screen without the top and bottom insets. They take no `or` or `offset`.
- The value after `or` and `offset` is a spacing step or a length, as in
  `bottom-safe-or-[12px]`.
- They sort like the class they belong to: `pt-safe` wins over `p-4`, and
  `pt-4` wins over `p-safe`.

They are not Tailwind's own. They are short for Tailwind classes that work here
too, such as `pt-[max(env(safe-area-inset-top),1rem)]`.

**On React Native** the insets come from
[`react-native-safe-area-context`](https://github.com/AppAndFlow/react-native-safe-area-context),
which Expo Router already installs and provides. In another app, install it and
put its `<SafeAreaProvider>` around the root; without the package the insets are
zero and Hozo warns. They have to be written in `className` where the compiler
can read them, not built while the app runs.

**On the Web** the browser reports zero unless the page asks to use the whole
screen:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

## Right-to-left layouts

Physical and logical edges mean what they mean in Tailwind, in both directions and on both platforms:

- **Logical classes mirror:** `ps-*`, `pe-*`, `ms-*`, `me-*`, `start-*` and `end-*` sit at the start or end of the line, so they change sides in RTL. Use them for spacing that should mirror.
- **Physical classes keep their side:** `pl-*`, `pr-*`, `ml-*`, `mr-*`, `left-*`, `right-*` and `border-l-*` stay on the left or right in RTL. Use them for spacing that should not mirror.
- **When both are written on one element:** `px-8 pl-1`, `ps-8 pl-1` and the like are settled by Tailwind's order, as on the Web.

React Native's default left/right swap (`I18nManager.swapLeftAndRightInRTL`, on by default on Android and iOS) would move a plain `paddingLeft` to the right in RTL. Wherever that changes the result, Hozo writes the edge as `paddingStart` or `paddingEnd` for the current direction instead, so the swap setting does not matter:

- **Where it applies:** a physical class that writes one side, or two different sides, and every physical class on an element that also writes the same edge logically.
- **Where it does not:** a class that writes both sides alike (`p-4`, `m-2`) stays physical, because the swap moves both sides together and nothing changes.

A `style` prop wins over the classes on every inline edge it writes, as an inline style does on the Web: `className="px-8" style={{ paddingRight: 99 }}` gives 99 on that side, although Yoga on its own prefers the class's `paddingEnd`. The `style` keeps React Native's own meaning, which Hozo does not rewrite: with the swap on, `paddingRight` in an RTL layout is the end side, as it would be without the class. Write `paddingStart` or `paddingEnd` when you mean a side of the line.

The [Android layout check](https://github.com/iray-tno/hozo/actions/runs/46758858254)
measured child positions with React Native's swap enabled in both directions.
In the demo's theme, `pl-4` gave about 13 dp on the left in both LTR and RTL,
while `ps-4` moved from left to right. The authored `paddingRight: 99`
won over `px-8` in both directions: about 99 dp on the right in LTR and on
the left in RTL. The plain React Native `paddingLeft` control moved to the
right in RTL, confirming that the swap was active. These measurements are
from an Android API 34 emulator, not iOS or physical hardware.

## Layout features React Native does not have natively

Several CSS layout features have no direct React Native `StyleSheet` property. Rather than dropping them silently, the Native backend lowers supported static subsets to small generated runtime wrappers in `@hozo/primitives/generated/*`:

- **CSS Grid (`grid`, `grid-cols-*`, `col-span-*`, `gap-*`):** lowered to `HozoGrid` and `HozoGridItem` on React Native for static `fr`, `px`, and `minmax(px, fr)` tracks.
- **Container queries (`@container`, `@md:...`):** lowered to `HozoContainer`, measuring the container's layout width via `onLayout`.
- **Child spacing (`space-x-*`, `space-y-*`, `divide-*`):** lowered to child-spacing helpers when static children require separator margins or borders.
- **Transitions (`transition-*`, `duration-*`, `ease-*`):** lowered to `Animated` interpolation on React Native for numeric transform and opacity properties.
- **Relative typography (`text-sm`, `text-lg`, `em`, `Heading`, `Small`):** propagated through Hozo's inherited text frame so nested `Text` nodes scale relative to their parent as they do in CSS.

## When React Native cannot draw a class

When a utility uses a CSS capability that React Native has no equivalent for, such as `float-left`, `columns-2` or `snap-x`, Hozo does not pretend it worked:

- **In the compiler:** the Native backend reports `WEB_ONLY_PROPERTY_ON_NATIVE` or `CLASS_NOT_DRAWN_ON_NATIVE` with the class and the reason, and `NOT_WIRED_ON_NATIVE` for a variant nothing on the platform drives.
- **How serious it is:** a layout that would come out wrong is an error. A `transition-*` with nothing to animate is a warning, because the change only arrives at once.
- **Cursors are the exception:** React Native has `cursor-auto` and `cursor-pointer`. Any other shape, such as `cursor-not-allowed`, becomes `auto` with no report: it means nothing to a finger.
- **In `/docs/components/`:** every `@hozo/ui` component page runs `nativeClassReport` over the component's source and prints the exact classes React Native cannot draw under the preview.

## Programmatic theme loading

Build integrations call `@hozo/tailwind` automatically. Tools that inspect a project outside a bundler can call it directly:

```ts
import { loadProjectTheme, loadStaticProjectTheme } from '@hozo/tailwind'

// Full Tailwind v4 resolver (used by Vite, Metro, Next, and Storybook integrations)
const theme = await loadProjectTheme(projectRoot, {
  css: 'src/theme.css',
  warn: (message) => console.warn(message),
})

// Read-only structural analysis with content hashes (used by @hozo/migration-audit)
const staticTheme = await loadStaticProjectTheme(projectRoot, 'src/theme.css')
```

`loadStaticProjectTheme` parses entry and imported CSS structurally without executing `@plugin`, `@config`, or remote stylesheets, recording content hashes so migration audits can verify whether two runs shared the exact same theme inputs.

## See it live

- **[How styles are resolved](../styles/):** the three compilation tiers (static, structurally conditional `cx`/`cn`, and the candidate stylesheet fallback).
- **[Tailwind, compiled](../../../tailwind/):** interactive side-by-side view of one component's TSX, generated Web CSS, and React Native `StyleSheet` output.
- **[Conformance Matrix](../../../conformance/):** live differential count of every Tailwind v4 utility tested against Tailwind's own engine and React Native's schema.
