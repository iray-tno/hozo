# @hozo/metro

<!-- generated: package-stability -->
> **Stable.** A breaking change comes only in a minor release, and the changelog says what to do about it. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

Metro integration for Hozo, for React Native and for Expo's Web output. On iOS and Android it lowers `View`/`Text`/`Pressable`/`Button` from `@hozo/core` into real React Native primitives plus a `StyleSheet.create({...})`, rewriting each component in place.

The integration is exercised by development and minified production Metro bundles. Physical-device validation is still pending.

## Setup

`metro.config.js`:

```js
const { getDefaultConfig } = require('expo/metro-config') // or '@react-native/metro-config'
const { withHozo } = require('@hozo/metro/config')

const projectRoot = __dirname
const config = getDefaultConfig(projectRoot)
module.exports = withHozo(config, { root: projectRoot })
```

Metro accepts a promised config, so `withHozo` can resolve the Tailwind theme and generate the dynamic candidate module before bundling begins. It preserves the supplied config and records an existing Babel transformer as its upstream, including Expo's or another tool's transformer.

## Expo's Web output

In an Expo project, `platform: 'web'` compiles to DOM elements and CSS, as `@hozo/vite` and `@hozo/next` do. `expo export --platform web` and the dev server both work with the setup above, and there is nothing more to import.

- **A module carries its own CSS**, as Expo's CSS Modules do. An export writes it under `_expo/static/css`, and the dev server replaces it when you edit the file. No `.hozo.css` file appears beside your source.
- **The reset, your font faces and the classes only a run-time value names** are two stylesheets generated when Metro starts, under `node_modules/.hozo/`. As on Native, a class name Metro has not seen needs a restart.
- **`react-native-web` stays in the project.** Expo Router uses it, and so does any React Native component Hozo does not compile.
- **Give `withHozo` the finished config.** It wraps `transformerPath`, so a `transformerPath` set afterwards takes the CSS away, and the build says so.

React Server Components are not covered. Neither is Metro for the Web without Expo: there every platform compiles to React Native.

[`examples/expo-router-demo`](../../examples/expo-router-demo) is exported this way on every pull request and driven in Chrome: links into Expo Router, a `Dialog`, a `SortableList`, a `WindowedTable` and a component from `@hozo/ui`, with no console errors.

## Importing from `@hozo/core` costs only what you use

Metro does not tree-shake, so a plain `import { Button } from '@hozo/core'` would load every pattern, primitive and form control the facade re-exports, used or not. The transformer rewrites named imports from `@hozo/core`, `@hozo/patterns`, `@hozo/primitives`, `@hozo/semantics`, `@hozo/typography`, `@hozo/behaviors` and `@hozo/form` to the modules that define each name, so an app pays for the components it imports. On the example app this took Hozo's share of the bundle from 591 KB to 436 KB. Expo's Web output splits them the same way, to the Web half of each package.

This happens only for files Metro transforms through `withHozo`. A project that resolves Hozo packages through a plain Metro config still gets the whole facade. Web bundlers (Vite, webpack, Rollup) tree-shake the same imports themselves. A `type` import, a namespace import (`import * as Hozo`) or a name the rewrite cannot trace stays on the barrel.

## TypeScript

Nothing to configure, as long as the project's `tsconfig.json` extends `expo/tsconfig.base` or `@react-native/typescript-config`. Both set:

```json
{ "compilerOptions": { "moduleResolution": "bundler", "customConditions": ["react-native"] } }
```

which is what makes `tsc` resolve the same entry point Metro does. Every Hozo package publishes two — `index.js` and `index.native.js` — behind a `react-native` export condition, and TypeScript matches that condition only when it is named. A hand-written `tsconfig.json` that extends neither preset has to say it itself; `customConditions` requires `moduleResolution` to be `bundler`, `node16` or `nodenext`.

Without it, an app is type-checked against the **Web** declarations: a native-only export such as `HozoText` from `@hozo/core/generated/text` reads as missing, and a component whose two halves differ is checked against the wrong half. It still bundles and runs correctly — this is the type layer only — which is why it goes unnoticed.

## What the generated candidate module is for

A `className` Hozo can't read statically — `<View className={getVariant()} />` — still has to produce styles. On Web that's free: the class string reaches the DOM and the browser matches it against a generated stylesheet. React Native has no CSS engine, so the string has to be resolved on device.

`withHozo` scans the project for class-shaped strings and writes `node_modules/.hozo/candidates.native.js`: a class-name → style-object map plus a resolver bound to it (from `@hozo/core/generated/class-resolver`, so an app that installed only `@hozo/core` resolves it under strict pnpm). Files with an unreadable `className` import it; files without one don't. The same module carries the resolved `preflight` choice to Native fallback components, so an uncompiled `Heading`, `Separator`, `Small`, `Sub`, or `Sup` uses the same browser defaults as compiled code. Metro redirects `@hozo/engine/project` automatically; no provider or application import is required. The lower-level `generateCandidateModule` API remains available from `@hozo/metro/project`.

It runs at config load rather than inside the transformer because Metro transforms in `jest-worker` subprocesses. Scanning there would mean several processes writing one cache file; the config layer is ordinary main-process code, so there's exactly one writer.

At the same time, the config captures the Tailwind entry and imported CSS once.
Workers restore those bytes rather than independently reading newer project CSS;
the generated fallback map and compiled styles therefore share the same theme
and common assessed scalar-order policy. Each complete map compares its own
local ranks; compiled output does not carry ordinals across worker boundaries.
An internal content-addressed snapshot under `node_modules/.hozo/` also carries
the full ordering seed, including static classes without adding those classes
to the runtime map. Each worker keeps separate iOS/Android/Web compiler sessions.
The startup transform-cache key includes this snapshot and Hozo's config facts.
Malformed transferred state is an error; an unassessed stylesheet retains the
existing warned lowering path, without claiming a canonical ordering context.

CSS imports, theme changes and class-helper configuration also require a Metro
restart. This is a startup snapshot, not a stylesheet watcher. Old
content-addressed snapshots are left intact for workers still using that epoch;
they are internal cache files, not application imports or shipped bundle data.

**Limitation:** the module is generated once, at config load. A class that only becomes a candidate *after* Metro started — a new string literal in a helper module — needs a Metro restart to appear. (`react-native-css` documents the same restriction for its transformer.)

**Limitation:** conditional runtime utilities require supported facts from their
actual owner. Assessed hover/focus/pressed/disabled scalar conditions use the
generated resolver's cached template when the owner supplies those facts;
unassessed conditions keep their existing diagnostics. In particular, do not
infer responsive/media support from scalar ordering. No runtime CSS parser,
provider or per-state rank sort is added by this policy.

## `dark:` and breakpoints need a component function

Written as a static `className`, `dark:` and `sm:`/`md:`/`lg:`/`xl:`/`2xl:` compile to a React hook from `@hozo/engine`, spliced as a statement at the top of the enclosing component:

```jsx
export function Card() {
  const __hozoDark = useHozoDark()
  return <View style={[styles.hozo_r0_0, __hozoDark && styles.hozo_r0_0_dark]} />
}
```

The hook has to be a statement. Inlining the call into the JSX (`style={[a, useHozoDark() && b]}`) breaks the rules of hooks as soon as the element sits behind a conditional, so JSX at module scope or in a component with a concise arrow body (`const Card = () => <View className="dark:..." />`) is a build error naming the fix.

A `renderItem` or `.map` callback is not a component, so its hook goes to the component around it. If a `useMemo` or `useCallback` is in between, the value is added to its dependency list, and the rows follow a theme change. With no component around the callback, it is a build error too.

`@hozo/engine` keeps **one** subscription per app, not one per component, and its snapshot is a coarse value — the breakpoint's name rather than the raw width. A resize that doesn't cross a breakpoint therefore re-renders nothing, and Android's keyboard-driven dimension events never reach it at all, since only width is an input.

## Errors vs. warnings

Error-severity diagnostics stop the build. The case that exists for is a Web-only utility (`block`, `grid`, `h-screen`) reaching the Native backend: there's no correct output, so continuing would ship a layout that looks right on Web and is silently wrong on device.

Everything else is a warning printed during the build.

## Existing React Native and Expo projects

Hozo compiles a file whose primitives come from `react-native`, with no
migration to `@hozo/core`:

```tsx
import { View, Text } from 'react-native'

export function Card() {
  return (
    <View className="rounded-xl p-4">
      <Text className="font-bold">Hello</Text>
    </View>
  )
}
```

The compiler always handled this — it matches on the JSX tag name and never
asks where the name came from, which is what proposal §2.1 promises. What
did not was the gate in front of it: every integration tested
`code.includes('@hozo/core')`, so an Expo project was skipped for not having
been rewritten.

Matching on the tag name is also why the gate cannot simply be widened. A
`<View>` from a third-party component library has its own props and its own
layout, and lowering it to a React Native `View` because the tag is spelled
`View` would replace someone's component with a different one. So a file is
compiled when *every* primitive-named binding in it comes from a module the
project trusts:

```js
withHozo(config, { sources: ['@hozo/core', 'react-native', './src/ui'] })
```

The default is `['@hozo/core', 'react-native']`. A file importing only from
modules outside that list is left alone silently — a project whose own
components are named `View` is not doing anything wrong. A file mixing the
two is left alone *with* a warning, because there its author has every
reason to expect lowering.

## Text classes on a container

On the Web a container's `text-*`, `font-*`, `leading-*` and `tracking-*`
classes reach every piece of text inside it, whichever component renders
it. React Native's `Text` inherits only from an enclosing `Text`, never from
a `View`, so Hozo carries them across:

```tsx
<View className="text-red-500 text-lg">
  <Label />           {/* from another file */}
  {children}
</View>
```

- **Where the compiler can see the `Text`,** it copies the container's
  classes onto it, and nothing runs on the device.
- **Where it cannot,** the value is read at run time. An outermost `Text`
  that does not set all of colour, size, weight, line height, letter
  spacing, alignment and transform reads the rest from the nearest
  container. A container whose children include one the compiler cannot see
  wraps them in a scope that renders no host.

This costs about 0.25 µs per outermost `Text` per render, and about 11 KB of
runtime in the bundle. See
[decision 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md)
for the rule and its measurements.

To keep only the copying, as releases before this one did:

```js
withHozo(config, { nativeTextInheritance: 'compiled' })
```

## @expo/ui and other component libraries

`@expo/ui` exports `Text`, `Button`, `List`, `ListItem`, `ScrollView` and
`TextInput` — every one a native SwiftUI or Jetpack Compose control that
shares nothing with the Hozo primitive of the same name but its spelling.
A compiler matching on tag names alone cannot tell them apart.

So the module list travels into the compiler and resolution happens **per
tag**. This file compiles:

```tsx
import { View } from 'react-native'
import { Button, Host } from '@expo/ui/swift-ui'

export function Screen() {
  return (
    <View className="p-4">
      <Host><Button label="Save" /></Host>
    </View>
  )
}
```

The `View` lowers and gets its styles; the `<Host><Button/></Host>` is
carried verbatim, the same treatment any component Hozo does not model
already gets. Refusing the whole file would have left the half Hozo
understands uncompiled; accepting it would have turned a SwiftUI button
into a `Pressable`.

Two Native-side guards had to learn the same distinction: a carried
`<Button>` is normally a build error, because Hozo's Button is a semantic
primitive and React Native's takes a `title` and renders no children — but
a carried `@expo/ui` Button is the correct outcome. And the generated
`react-native` import skips any name the file already binds to something
else.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
