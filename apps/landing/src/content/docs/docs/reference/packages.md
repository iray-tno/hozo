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

Every package is `0.x`. A status is given only where a package is less
finished than the rest.

## Build and author

| Package | What it is for | Docs |
| --- | --- | --- |
| `@hozo/core` | The one import for apps: primitives, semantics, typography and patterns, re-exported. | [Getting started](../../getting-started/) |
| `@hozo/vite` | The compiler as a Vite plugin (Web). | [Vite](../../getting-started/vite/) |
| `@hozo/next` | The compiler in Next.js (Web). | [Next.js](../../getting-started/next/) |
| `@hozo/metro` | The compiler in Metro (React Native, Expo). | [Metro](../../getting-started/metro/) |
| `@hozo/storybook` | A zero-config Storybook preset. | [Storybook](../../getting-started/storybook/) |
| `@hozo/tailwind` | Tailwind classes, compiled for both platforms. | [Tailwind CSS](../../guides/tailwind/) |
| `@hozo/compiler` | The Rust compiler, as the build integrations call it. | [Architecture](../../concepts/architecture/) |
| `@hozo/engine` | The runtime the compiled output calls, for what is only known at run time. | [How the packages stack](../../concepts/packages/) |
| `@hozo/cli` | The `hozo` command. | [Migration Audit](../../migration/migration-audit/) |
| `create-hozo` | Scaffold a new Hozo app in one command (`npm create hozo@latest`). | [Getting started](../../getting-started/) |

## Components

| Package | What it is for | Docs |
| --- | --- | --- |
| `@hozo/primitives` | `View`, `Text`, `Button`, `Image` and the rest: what the compiler lowers. | [Primitives](../primitives/) |
| `@hozo/semantics` | Landmarks and document structure. | [Primitives](../primitives/) |
| `@hozo/typography` | Text formatting, CJK ruby and font assets. | [Typography & Font Assets](../typography-and-fonts/) |
| `@hozo/behaviors` | Focus scopes, roving focus, live regions, portals, dismissal, positioning, i18n. | [Behaviors & i18n](../behaviors/) |
| `@hozo/patterns` | Headless widgets: tabs, menus, comboboxes, trees and more. | [Headless Patterns & Form](../patterns-and-form/) |
| `@hozo/form` | Forms, validation and date selection. | [Headless Patterns & Form](../patterns-and-form/) |
| `@hozo/ui` | The styled component library, shipped as source and compiled with your theme. | [Components](../../components/) |
| `@hozo/navigation` | Router-agnostic links and deep links. | [Navigation & Deep Links](../navigation/) |
| `@hozo/native` | The native module for what React Native does not expose, such as TalkBack focus restoration. | [Native Focus](../native/) |

## Graphics and embedded content

| Package | What it is for | Docs |
| --- | --- | --- |
| `@hozo/charts` | Accessible charts with a summary and a data table. | [Charts](../../graphics-and-media/charts/) |
| `@hozo/svg` | SVG on the Web and through `react-native-svg`. | [SVG](../../graphics-and-media/svg/) |
| `@hozo/canvas` | A 2D scene on Canvas 2D and Skia. | [2D Canvas](../../graphics-and-media/canvas/) |
| `@hozo/three` | Three.js scenes, projected or GPU-rendered. | [Three.js & 3D](../../graphics-and-media/three/) |
| `@hozo/media` | Video and audio with shared controls. | [Video & Audio](../../graphics-and-media/media/) |
| `@hozo/webview` | An iframe on the Web, `react-native-webview` on Native. | [WebView](../../graphics-and-media/webview/) |
| `@hozo/maps` | MapLibre maps, with a list a screen reader can walk. Run on an Android emulator and an iOS simulator, not yet on a phone. | [Maps](../../graphics-and-media/maps/) |

## Agents and other renderers

| Package | What it is for | Docs |
| --- | --- | --- |
| `@hozo/a2ui` | Render an agent's A2UI messages with `@hozo/ui`. | [Agent-driven UI](../../renderers/a2ui/) |
| `@hozo/nitro-ui` | Compile to NitroUI host views. **Experimental:** emits no accessibility props yet. | [NitroUI](../../renderers/nitro-ui/) |

## Migrating a React Native app

| Package | What it is for | Docs |
| --- | --- | --- |
| `@hozo/rn-compat` | React Native APIs, for migrating step by step. | [React Native Compatibility](../rn-compat/) |
| `@hozo/migration-audit` | Measures how much of an app Hozo can lower (`hozo dry-fit`). | [Migration Audit](../../migration/migration-audit/) |

Each package's README, on npm and in
[`packages/`](https://github.com/iray-tno/hozo/tree/main/packages), lists
its full API.
