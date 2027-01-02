---
title: "Universal SVG (@hozo/svg)"
description: "One Svg namespace and Icon primitive for Web and React Native, with cross-platform SVG filters."
sidebar:
  order: 1
---

`@hozo/svg` provides universal SVG primitives with one namespace across Web and React Native.

```tsx
import { Svg } from '@hozo/svg'

export function Mark() {
  return (
    <Svg viewBox="0 0 24 24" accessibilityLabel="Complete">
      <Svg.Circle cx={12} cy={12} r={10} />
      <Svg.Path d="M8 12l3 3 5-5" />
    </Svg>
  )
}
```

**Works standalone:** `@hozo/svg` runs in an existing React or React Native app without the Hozo compiler through its runtime components (`react-native-svg` on Native, plus Skia for extended filter graphs). When you also add a Hozo build plugin, Web lowers `Svg.*` directly to intrinsic `<svg>`, `<circle>`, and `<path>` elements with zero runtime wrapper, Native compiles `fill-*`/`stroke-*` classes, and Metro omits the Skia filter entry when unused (see [Use packages standalone](../../standalone/)).

Install `react-native-svg` (`15.9.0` or newer) only in projects that render SVG on React Native. On React Native 0.89, Android needs `15.16.1` or newer to build:

```sh
pnpm add @hozo/svg
# On React Native only:
npx expo install react-native-svg
```

`Svg.Link` is a semantic `<a href>` inside the SVG on the Web and a router-aware pressable group on React Native, connected to the same [`@hozo/navigation`](../../reference/navigation/) provider as `Link` and `Button href`.

## Icons (`Icon`)

`Icon` draws an icon from data as an inline `<svg>` on the Web and `react-native-svg` on React Native:

```tsx
import { Icon } from '@hozo/svg'
import { Search, Wifi } from 'lucide' // or the set's per-icon module on Metro

<Icon icon={Search} size={16} />                     // beside a word: decorative, hidden
<Icon icon={Wifi} accessibilityLabel="Connected" />  // the information itself: an image
```

- **No icon set is bundled.** `icon` takes the `IconNode` tuple shape that `lucide` exports for every icon (`[['path', { d }], ['circle', { cx, cy, r }], …]`). Your application brings the icon set it chose and imports only the icons it uses — crucial on Metro, which does not tree-shake barrel modules.
- **Decorative unless named.** Without `accessibilityLabel`, an icon is `aria-hidden="true"` on the Web and hidden from TalkBack and VoiceOver on React Native. With `accessibilityLabel`, it becomes `role="img"` with a `<title>` on the Web and an accessible `image` element on React Native.
- **Other grids.** `viewBox` is `0 0 24 24` by default. For icons drawn on 16 units, pass `viewBox="0 0 16 16"`; `strokeWidth` is in the same units. Shapes are stroked, not filled, so a filled set such as Octicons needs `Svg` instead.
- **Colour.** `Icon` takes the surrounding text colour: `currentColor` on the Web, and on React Native the colour that a `text-*` class gives the Hozo button or `View` around it, or black where there is none. `color` sets another.

## Cross-platform SVG filters

Use [SVG filters](./filters/) for blur, shadows, colour transforms, and
extended effects. The guide explains which Native graphs need Skia and how
to diagnose clipped effects or platform differences.

### Android blur radius compensation

The guide's [platform notes](./filters/#check-platform-differences) explain
the Android core blur correction and the radius limit.

## See it live

- **[Universal SVG showcase](../../../svg/):** interactive filter studio and side-by-side specimens.
- **[Conformance Matrix](../../../conformance/):** live filter element coverage across Web and React Native.
