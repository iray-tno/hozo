---
title: "Packages"
description: "Every published @hozo package: what it is for, its status, and where its documentation is."
sidebar:
  order: 0
---

Every package Hozo publishes, grouped by what you would install it for.
Most apps install [`@hozo/core`](#build-and-author) and one build
integration, and add the others as they need them. You can also drop several
packages directly into an existing React or React Native app without adopting
Hozo everywhere — see [Use packages standalone](../../standalone/) and
[How the packages stack](../../concepts/packages/).

Every package shares one `0.x` version number, so the number does not say
how settled a package is. The **Stability** column does.

## Stability

- **Stable**: a breaking change comes only in a minor release (0.11 to 0.12,
  for example). Its changelog entry starts with `**Breaking:**` and says what
  to do. A name is deprecated for one minor release before it is removed. A
  change to layout, look, keyboard behaviour or the accessibility tree counts
  as breaking when correct code relied on it.
- **Experimental**: anything may change in any release. The package's README
  says what is missing.
- **Internal**: Hozo's own packages need it. Do not import it from an app.

In every package, `generated/*` entries are internal. So is a name that
starts with `Hozo` when the same name exists without it, such as `HozoChip`
beside `Chip`.

[RFC 027](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/027-package-stability.md)
says how the levels are decided and what 1.0 requires.

## Build and author

| Package | What it is for | Standalone | Stability | Docs |
| --- | --- | --- | --- | --- |
| `@hozo/core` | The one import for apps: primitives, semantics, typography and patterns, re-exported. | With plugin | Stable | [Getting started](../../getting-started/) |
| `@hozo/vite` | The compiler as a Vite plugin (Web). | Build plugin | Stable | [Vite](../../getting-started/vite/) |
| `@hozo/next` | The compiler in Next.js (Web). | Build plugin | Stable | [Next.js](../../getting-started/next/) |
| `@hozo/metro` | The compiler in Metro (React Native, Expo). | Build plugin | Stable | [Metro](../../getting-started/metro/) |
| `@hozo/storybook` | A zero-config Storybook preset. | Build plugin | Stable | [Storybook](../../getting-started/storybook/) |
| `@hozo/tailwind` | Tailwind classes, compiled for both platforms. | With plugin | Stable | [Tailwind CSS](../../guides/tailwind/) |
| `@hozo/compiler` | The Rust compiler, as the build integrations call it. | Internal | Internal | [Architecture](../../concepts/architecture/) |
| `@hozo/engine` | The runtime the compiled output calls, for what is only known at run time. | Internal | Internal | [How the packages stack](../../concepts/packages/) |
| `@hozo/cli` | The `hozo` command (`init`, `add`, `dry-fit`, `show`, `explain`, `spec`, `widget`, `mcp`). | Yes (CLI) | Stable | [Diagnostics, CLI & MCP](../../guides/diagnostics/) |
| `create-hozo` | Scaffold a new Hozo app in one command (`npm create hozo@latest`). | Yes (CLI) | Experimental | [Getting started](../../getting-started/) |

## Components

| Package | What it is for | Standalone | Stability | Docs |
| --- | --- | --- | --- | --- |
| `@hozo/primitives` | `View`, `Text`, `Button`, `Image` and the rest: what the compiler lowers. | With plugin | Stable | [Primitives](../primitives/) |
| `@hozo/semantics` | Landmarks and document structure. | With plugin | Stable | [Primitives](../primitives/) |
| `@hozo/typography` | Text formatting, CJK ruby and font assets. | With plugin | Stable | [Typography & Font Assets](../typography-and-fonts/) |
| `@hozo/behaviors` | Focus scopes, roving focus, live regions, portals, dismissal, positioning, i18n. | Yes | Stable | [Behaviors & i18n](../behaviors/) |
| `@hozo/patterns` | Headless widgets: tabs, menus, comboboxes, trees and more. | With plugin | Stable | [Headless Patterns & Form](../patterns-and-form/) |
| `@hozo/form` | Forms, validation and date selection. | With plugin | Stable | [Headless Patterns & Form](../patterns-and-form/) |
| `@hozo/ui` | The styled component library, shipped as source and compiled with your theme. | With plugin | Stable | [Components](../../components/) |
| `@hozo/navigation` | Router-agnostic links and deep links. | With plugin (`.well-known` CLI standalone) | Stable | [Navigation & Deep Links](../navigation/) |
| `@hozo/native` | The native module for what React Native does not expose, such as TalkBack focus restoration. | Yes | Stable | [Native Focus](../native/) |

## Graphics and embedded content

All packages in this group work without the Hozo compiler; adding a Hozo build
plugin unlocks optional optimizations. See [Use packages standalone](../../standalone/).

| Package | What it is for | Standalone | Stability | Docs |
| --- | --- | --- | --- | --- |
| `@hozo/charts` | Accessible charts with a summary and a data table. | Yes | Stable | [Charts](../../graphics-and-media/charts/) |
| `@hozo/svg` | SVG on the Web and through `react-native-svg`. | Yes | Stable | [SVG](../../graphics-and-media/svg/) |
| `@hozo/canvas` | A 2D scene on Canvas 2D and Skia. | Yes | Stable | [2D Canvas](../../graphics-and-media/canvas/) |
| `@hozo/three` | Three.js scenes, projected or GPU-rendered. | Yes | Stable, except `@hozo/three/r3f-native` | [Three.js & 3D](../../graphics-and-media/three/) |
| `@hozo/media` | Video and audio with shared controls. | Yes | Stable | [Video & Audio](../../graphics-and-media/media/) |
| `@hozo/webview` | An iframe on the Web, `react-native-webview` on Native. | Yes | Stable | [WebView](../../graphics-and-media/webview/) |
| `@hozo/maps` | MapLibre maps, with a list a screen reader can walk. Run on an Android emulator and an iOS simulator, not yet on a phone. | Yes | Experimental | [Maps](../../graphics-and-media/maps/) |
| `@hozo/commit-graph` | A commit history with its branches and merges. Not yet run on a phone. | Yes | Experimental | [Commit graph](../../graphics-and-media/commit-graph/) |

## Agents and other renderers

| Package | What it is for | Standalone | Stability | Docs |
| --- | --- | --- | --- | --- |
| `@hozo/a2ui` | Render an agent's A2UI messages with `@hozo/ui`. | Core & `/schemas` yes; `/catalog` with plugin | Stable, except `@hozo/a2ui/basic` | [Agent-driven UI](../../renderers/a2ui/) |
| `@hozo/nitro-ui` | Compile to NitroUI host views. It emits no accessibility props yet. | Build plugin | Experimental | [NitroUI](../../renderers/nitro-ui/) |

## Migrating a React Native app

| Package | What it is for | Standalone | Stability | Docs |
| --- | --- | --- | --- | --- |
| `@hozo/rn-compat` | React Native APIs, for migrating step by step. | With plugin | Stable | [React Native Compatibility](../rn-compat/) |

Each package's README, on npm and in
[`packages/`](https://github.com/iray-tno/hozo/tree/main/packages), lists
its full API.
