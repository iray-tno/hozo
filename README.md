# Hozo

[![npm](https://img.shields.io/npm/v/@hozo/core?label=npm&color=c8a882)](https://www.npmjs.com/package/@hozo/core)
[![crates.io](https://img.shields.io/crates/v/hozo_parser?color=c8a882)](https://crates.io/crates/hozo_parser)
[![CI](https://github.com/iray-tno/hozo/actions/workflows/ci.yml/badge.svg)](https://github.com/iray-tno/hozo/actions/workflows/ci.yml)
[![Native](https://github.com/iray-tno/hozo/actions/workflows/native.yml/badge.svg)](https://github.com/iray-tno/hozo/actions/workflows/native.yml)
[![Security Audit](https://github.com/iray-tno/hozo/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/iray-tno/hozo/actions/workflows/security.yml)
[![Conformance](https://img.shields.io/badge/conformance-matrix-556348)](https://iray-tno.github.io/hozo/conformance/)
[![License: MIT](https://img.shields.io/badge/license-MIT-9e3d31)](LICENSE)

> Write React Native. Ship semantic HTML on the Web and native UI on iOS and Android.

Hozo is a universal UI framework for React Native, compiled by a compiler
written in Rust. You write components with React Native's vocabulary (`View`,
`Text`, `Pressable`, and semantic primitives such as `Heading` and `Section`)
and Tailwind classes, or take them ready-made from `@hozo/ui`. The build turns
them into semantic HTML, CSS and ARIA on the Web, and into React Native
components and `StyleSheet` values on iOS and Android. What the build can read
is compiled; only what it cannot read is left to a small runtime. Along the way
it checks semantics and accessibility, and tells whoever runs it, a person or
an agent, what to change.

**[Documentation](https://iray-tno.github.io/hozo/docs/)** · [Standalone packages](https://iray-tno.github.io/hozo/docs/standalone/) · [Website](https://iray-tno.github.io/hozo/) · [REPL](https://iray-tno.github.io/hozo/repl/) · [Storybook](https://iray-tno.github.io/hozo/storybook/) · [Conformance](https://iray-tno.github.io/hozo/conformance/) · [Releases](https://github.com/iray-tno/hozo/releases)

## What it does

```tsx
import { Heading, Section, Text } from '@hozo/core'

export function Welcome() {
  return (
    <Section accessibilityLabel="Welcome" className="gap-2 p-6">
      <Heading level={2} className="text-xl font-bold">Hello</Heading>
      <Text className="text-gray-600">Compiled at build time.</Text>
    </Section>
  )
}
```

On the Web, the build writes this (compiler output, unedited):

```tsx
<section className="hozo-view hozo-9hei4i-r0-0" aria-label={"Welcome"}><h2 className="hozo-9hei4i-r0-1">Hello</h2><span className="hozo-9hei4i-r0-2">Compiled at build time.</span></section>
```

```css
.hozo-9hei4i-r0-0 { gap: 8px; padding-top: 24px; padding-right: 24px; padding-bottom: 24px; padding-left: 24px; }
.hozo-9hei4i-r0-1 { font-size: 20px; line-height: var(--tw-leading, 28px); font-weight: 700; }
.hozo-9hei4i-r0-2 { color: oklch(44.6% 0.03 256.802); }
```

A `<section>` with a name is a region landmark, the heading is an `<h2>`, and
the classes are real CSS. No React Native for Web and no style runtime is
involved. On React Native the same source becomes `View` and `Text` with
`StyleSheet` values, and the heading a `Text` with the `header` role. The
[REPL](https://iray-tno.github.io/hozo/repl/) shows both outputs for anything
you type.

## What's in it

Beyond the compiler and the primitives in `@hozo/core`:

- **[Components](https://iray-tno.github.io/hozo/docs/components/)**: `@hozo/ui`,
  59 styled components shipped as source, so your build compiles them with
  your theme. The unstyled widgets they are built on are `@hozo/patterns`.
- **[Graphics and embedded content](https://iray-tno.github.io/hozo/docs/graphics-and-media/)**:
  charts, maps, WebView, SVG, 2D Canvas, Three.js, and video/audio, as
  separate packages for the Web and React Native. Each page says what its
  Native side needs and how far it goes.
- **[Migration Audit](https://iray-tno.github.io/hozo/docs/migration/migration-audit/)**:
  `hozo dry-fit` reports what Hozo would change in an existing React Native
  app, for a person or for CI.
- **[Agents and other renderers](https://iray-tno.github.io/hozo/docs/renderers/)**:
  render an agent's A2UI messages with `@hozo/ui` components on the Web and
  React Native, compile declarative TSX to SwiftUI and Jetpack Glance widgets,
  or, experimentally, target NitroUI.

## Use packages standalone

You do not need to adopt Hozo for an entire project to use its cross-platform
packages. These seven work directly in an existing React or React Native app
with no Hozo compiler required:

| Package | What it gives you on Web & React Native | Guide |
| --- | --- | --- |
| `@hozo/charts` | Accessible Bar, Line, Area, Scatter, Heatmap, Pie, Funnel, Treemap, and Sankey charts with keyboard exploration and data tables | [Charts](https://iray-tno.github.io/hozo/docs/graphics-and-media/charts/) |
| `@hozo/maps` | Interactive MapLibre maps from one description, with a screen-reader-accessible place list *(experimental)* | [Maps](https://iray-tno.github.io/hozo/docs/graphics-and-media/maps/) |
| `@hozo/webview` | Unified `<iframe>` / `react-native-webview` embedding with sandboxing and messaging | [WebView](https://iray-tno.github.io/hozo/docs/graphics-and-media/webview/) |
| `@hozo/svg` | One `Svg` namespace, `Icon` primitive, and cross-platform SVG filters | [SVG](https://iray-tno.github.io/hozo/docs/graphics-and-media/svg/) |
| `@hozo/canvas` | Declarative retained-mode 2D scenes on Canvas 2D and React Native Skia | [2D Canvas](https://iray-tno.github.io/hozo/docs/graphics-and-media/canvas/) |
| `@hozo/three` | Portable 3D projection onto Canvas plus WebGL, WebGPU, and React Three Fiber entry points | [Three.js & 3D](https://iray-tno.github.io/hozo/docs/graphics-and-media/three/) |
| `@hozo/commit-graph` | A commit history with its branches and merges drawn beside it *(experimental)* | [Commit graph](https://iray-tno.github.io/hozo/docs/graphics-and-media/commit-graph/) |

Add the Hozo plugin later (`npx @hozo/cli init --write`) to unlock optional
build-time optimizations — automatic MapLibre workers, zero-runtime SVG
lowering, Tailwind paint classes on Canvas, and Native `className` — without
rewriting your existing screens. See
[Use packages standalone](https://iray-tno.github.io/hozo/docs/standalone/)
and [Packages](https://iray-tno.github.io/hozo/docs/reference/packages/) for
the full list and stability levels.

## Try it

Start a new project in one command (Web or Expo for iOS, Android and Web):

```sh
npm create hozo@latest my-app
npm create hozo@latest my-mobile-app -- --template expo
```

To add Hozo to an existing project, run `npx @hozo/cli init --write` or follow
the guide for your stack:

| Stack | Install | Guide |
| --- | --- | --- |
| Vite 8+ | `@hozo/vite` | [Vite](https://iray-tno.github.io/hozo/docs/getting-started/vite/) |
| Next.js | `@hozo/next` | [Next.js](https://iray-tno.github.io/hozo/docs/getting-started/next/) |
| React Native, Expo | `@hozo/metro` | [Metro](https://iray-tno.github.io/hozo/docs/getting-started/metro/) |
| Astro | `@hozo/vite` | [Astro](https://iray-tno.github.io/hozo/docs/getting-started/astro/) |
| Storybook | `@hozo/storybook` | [Storybook](https://iray-tno.github.io/hozo/docs/getting-started/storybook/) |
| TanStack Start | `@hozo/vite` | [TanStack Start](https://iray-tno.github.io/hozo/docs/getting-started/tanstack-start/) |

To try it without installing anything, open a template in StackBlitz:
[a sales dashboard](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard)
with charts and forms,
[an agent's UI over A2UI](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/a2ui),
[the Vite guide's project](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/vite),
[the Astro guide's project](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/astro),
[the Next.js guide's project](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/next),
or [the TanStack Start guide's project](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/tanstack-start).
These projects are in [`templates/`](templates/), and are what `npm create hozo` copies.
So is [one app for iOS, Android and the Web](templates/expo/), on Expo, which
runs on your machine rather than in StackBlitz.

On Vite, for example:

```sh
npm install --save-dev @hozo/vite @hozo/compiler
npm install @hozo/core
```

```ts
// vite.config.ts: hozo() before react(), so it sees the JSX as written
plugins: [hozo({ css: 'src/theme.css' }), react()]
```

If something stops you, [Troubleshooting](https://iray-tno.github.io/hozo/docs/troubleshooting/)
lists what others hit first. For an existing React Native app,
`npx @hozo/cli dry-fit .` reports what Hozo would change before you
change anything.

## Status

**Early, `0.x`.** Published to npm and crates.io, and tested in CI on every
change; the Native backend also runs weekly on an Android emulator and an iOS
simulator. Public APIs and package boundaries may still change in any minor
release.

What is partial, manual or not yet tested is listed in
[What Hozo does not do yet](https://iray-tno.github.io/hozo/docs/status/).
How far the output matches Tailwind, React Native and WAI-ARIA is measured, not
claimed: see the [Conformance Matrix](https://iray-tno.github.io/hozo/conformance/).

## Learn more

- [How styles are resolved](https://iray-tno.github.io/hozo/docs/guides/styles/): what compiles, and what is left to the runtime
- [Accessibility](https://iray-tno.github.io/hozo/docs/guides/accessibility/): ARIA as the vocabulary, checked on every build
- [How the packages stack](https://iray-tno.github.io/hozo/docs/concepts/packages/): which packages the compiler runs and which your app runs
- [Design decisions](docs/decisions/): settled questions, with the evidence
- [docs/proposal.md](docs/proposal.md): the design document (Japanese)
- For language models: [llms.txt](https://iray-tno.github.io/hozo/llms.txt)
  lists every docs page, and [llms-full.txt](https://iray-tno.github.io/hozo/llms-full.txt)
  is all of them in one file

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) has the repository layout, setup, and the
checks a pull request runs. Agents also read [AGENTS.md](AGENTS.md).

Found a security problem? [SECURITY.md](SECURITY.md) says how to report it in private.

## License

MIT — see [LICENSE](LICENSE).
