---
title: "TanStack Start"
description: "Add Hozo to a TanStack Start app."
sidebar:
  order: 6
---

TanStack Start builds with Vite, so it takes `@hozo/vite`.

To see the result before setting anything up,
[open the finished project in StackBlitz](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/tanstack-start).
It runs in the browser using the WebAssembly build of the compiler.
To start a new app from [the same project](https://github.com/iray-tno/hozo/tree/main/templates/tanstack-start),
run `npm create hozo@latest my-app -- --template tanstack-start`. To add Hozo to an app
you already have:

```sh
npm install --save-dev @hozo/vite @hozo/compiler
npm install @hozo/core
```

The plugin goes first in the list, before any plugin that transforms the
source:

```ts
import { hozo } from '@hozo/vite'

export default defineConfig({
  plugins: [hozo({ css: 'src/theme.css' }), tanstackStart(), viteReact(), nitro()],
})
```

## Tailwind already in the project

TanStack's starters add Tailwind through `@tailwindcss/vite`, with
`src/styles/app.css` importing it. Point `css` at that stylesheet, put
`hozo()` before `tailwindcss()`, and turn Hozo's preflight off, since
Tailwind already emits one:

```ts
export default defineConfig({
  plugins: [
    hozo({ css: 'src/styles/app.css', preflight: false }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
    nitro(),
  ],
})
```
