---
title: "Packages"
description: "Every published @hozo package: what it is for, its status, and where its documentation is."
sidebar:
  order: 0
---

Every package Hozo publishes, grouped by what you would install it for.
Most apps install [`@hozo/core`](#build-and-author) and one build
integration, and add the others as they need them. See
[How the packages stack](../../concepts/packages/) for how they depend on
each other.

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

| Package | What it is for | Stability | Docs |
| --- | --- | --- | --- |
| `@hozo/core` | The one import for apps: primitives, semantics, typography and patterns, re-exported. | Stable | [Getting started](../../getting-started/) |
| `@hozo/vite` | The compiler as a Vite plugin (Web). | Stable | [Vite](../../getting-started/vite/) |
| `@hozo/next` | The compiler in Next.js (Web). | Stable | [Next.js](../../getting-started/next/) |
| `@hozo/metro` | The compiler in Metro (React Native, Expo). | Stable | [Metro](../../getting-started/metro/) |
| `@hozo/storybook` | A zero-config Storybook preset. | Stable | [Storybook](../../getting-started/storybook/) |
| `@hozo/tailwind` | Tailwind classes, compiled for both platforms. | Stable | [Tailwind CSS](../../guides/tailwind/) |
| `@hozo/compiler` | The Rust compiler, as the build integrations call it. | Internal | [Architecture](../../concepts/architecture/) |
| `@hozo/engine` | The runtime the compiled output calls, for what is only known at run time. | Internal | [How the packages stack](../../concepts/packages/) |
| `@hozo/cli` | The `hozo` command (`init`, `add`, `dry-fit`, `show`, `explain`, `spec`, `widget`, `mcp`). | Stable | [Diagnostics, CLI & MCP](../../guides/diagnostics/) |
| `create-hozo` | Scaffold a new Hozo app in one command (`npm create hozo@latest`). | Experimental | [Getting started](../../getting-started/) |

## Components

| Package | What it is for | Stability | Docs |
| --- | --- | --- | --- |
| `@hozo/primitives` | `View`, `Text`, `Button`, `Image` and the rest: what the compiler lowers. | Stable | [Primitives](../primitives/) |
| `@hozo/semantics` | Landmarks and document structure. | Stable | [Primitives](../primitives/) |
| `@hozo/typography` | Text formatting, CJK ruby and font assets. | Stable | [Typography & Font Assets](../typography-and-fonts/) |
| `@hozo/behaviors` | Focus scopes, roving focus, live regions, portals, dismissal, positioning, i18n. | Stable | [Behaviors & i18n](../behaviors/) |
| `@hozo/patterns` | Headless widgets: tabs, menus, comboboxes, trees and more. | Stable | [Headless Patterns & Form](../patterns-and-form/) |
| `@hozo/form` | Forms, validation and date selection. | Stable | [Headless Patterns & Form](../patterns-and-form/) |
| `@hozo/ui` | The styled component library, shipped as source and compiled with your theme. | Stable | [Components](../../components/) |
| `@hozo/navigation` | Router-agnostic links and deep links. | Stable | [Navigation & Deep Links](../navigation/) |
| `@hozo/native` | The native module for what React Native does not expose, such as TalkBack focus restoration. | Stable | [Native Focus](../native/) |

## Graphics and embedded content

| Package | What it is for | Stability | Docs |
| --- | --- | --- | --- |
| `@hozo/charts` | Accessible charts with a summary and a data table. | Stable | [Charts](../../graphics-and-media/charts/) |
| `@hozo/svg` | SVG on the Web and through `react-native-svg`. | Stable | [SVG](../../graphics-and-media/svg/) |
| `@hozo/canvas` | A 2D scene on Canvas 2D and Skia. | Stable | [2D Canvas](../../graphics-and-media/canvas/) |
| `@hozo/three` | Three.js scenes, projected or GPU-rendered. | Stable, except `@hozo/three/r3f-native` | [Three.js & 3D](../../graphics-and-media/three/) |
| `@hozo/media` | Video and audio with shared controls. | Stable | [Video & Audio](../../graphics-and-media/media/) |
| `@hozo/webview` | An iframe on the Web, `react-native-webview` on Native. | Stable | [WebView](../../graphics-and-media/webview/) |
| `@hozo/maps` | MapLibre maps, with a list a screen reader can walk. Run on an Android emulator and an iOS simulator, not yet on a phone. | Experimental | [Maps](../../graphics-and-media/maps/) |

## Agents and other renderers

| Package | What it is for | Stability | Docs |
| --- | --- | --- | --- |
| `@hozo/a2ui` | Render an agent's A2UI messages with `@hozo/ui`. | Stable, except `@hozo/a2ui/basic` | [Agent-driven UI](../../renderers/a2ui/) |
| `@hozo/nitro-ui` | Compile to NitroUI host views. It emits no accessibility props yet. | Experimental | [NitroUI](../../renderers/nitro-ui/) |

## Migrating a React Native app

| Package | What it is for | Stability | Docs |
| --- | --- | --- | --- |
| `@hozo/rn-compat` | React Native APIs, for migrating step by step. | Stable | [React Native Compatibility](../rn-compat/) |
| `@hozo/migration-audit` | Measures how much of an app Hozo can lower (`hozo dry-fit`). | Stable | [Migration Audit](../../migration/migration-audit/) |

Each package's README, on npm and in
[`packages/`](https://github.com/iray-tno/hozo/tree/main/packages), lists
its full API.
