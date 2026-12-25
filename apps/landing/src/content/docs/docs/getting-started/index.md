---
title: "Getting started"
description: "Pick the page for your bundler or framework; they all take the same options."
sidebar:
  order: 0
  label: "Choose your stack"
---

## Create a new app

Start from an empty folder with one command:

```sh
npm create hozo@latest my-app
```

Pass `--template` to skip the prompt (for scripts, CI or agents):

```sh
npm create hozo@latest my-app -- --template vite
npm create hozo@latest my-mobile-app -- --template expo
```

Available templates: `vite`, `expo` (iOS, Android and Web), `next`, `astro`,
`tanstack-start`, `dashboard` and `a2ui`. Pass `--no-install` to copy files
without running install, or `--format json` for machine-readable output.

## Add Hozo to an existing project

Hozo plugs into the build you already have. In a project that builds,
`hozo init` makes the edits these pages describe:

```sh
npx @hozo/cli init           # what it would install, create and edit
npx @hozo/cli init --write   # do it, then check the setup with hozo square
```

It installs the packages, picks or creates the stylesheet, and adds Hozo to
the config. A config it does not recognise is left alone, and it prints the
lines to add instead. To do it by hand, or to see what it did, pick your
stack:

| Stack | Package | Page |
| --- | --- | --- |
| Vite 8+ | `@hozo/vite` | [Vite](./vite/) |
| Next.js (Turbopack or webpack) | `@hozo/next` | [Next.js](./next/) |
| React Native, Expo | `@hozo/metro` | [Metro](./metro/) |
| Astro | `@hozo/vite` | [Astro](./astro/) |
| Storybook | `@hozo/storybook` | [Storybook](./storybook/) |
| TanStack Start | `@hozo/vite` | [TanStack Start](./tanstack-start/) |

To try Hozo without installing anything, open a starter in StackBlitz:
[Vite](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/vite),
[Astro](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/astro),
[Next.js](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/next),
[TanStack Start](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/tanstack-start),
[a sales dashboard](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard)
with charts, a table and forms built from the published packages,
or [an agent's UI over A2UI](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/a2ui).
For an app on iOS, Android and the Web, copy
[the Expo template](https://github.com/iray-tno/hozo/tree/main/templates/expo)
with `npx degit iray-tno/hozo/templates/expo my-app`.

To build a smaller one yourself, step by step, follow
[the tutorial](../tutorial/).

## The one option most projects need

Every integration takes the same options, and the only one most projects
need is `css` — the path to the Tailwind entry stylesheet that defines the
project's design tokens. Left out, Hozo looks for the usual filenames and
falls back to Tailwind's defaults if it finds none. If your tokens live
somewhere it did not guess, say so: a project compiled against the wrong
palette gets wrong numbers and unresolved variables, not an error.

## Before you start

- **Vite projects need Vite 8 or newer.** On Vite 6 or 7 the build fails at
  config load with an error that names neither Vite nor its version.
- **React Native 0.87 on Android needs one dependency pinned.** See
  [Metro](./metro/).
- If something else stops you, [Troubleshooting](../troubleshooting/) lists
  what others have hit.
