# Hozo + TanStack Start

The project the [TanStack Start guide](https://iray-tno.github.io/hozo/docs/getting-started/tanstack-start/) sets up, ready to run: TanStack Start, React and Hozo, with every package from npm. The page is rendered on the server as HTML with compiled classes, then hydrated, which is when its button starts counting.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/tanstack-start)

## On your machine

```sh
npx degit iray-tno/hozo/templates/tanstack-start my-app
cd my-app
npm install
npm run dev
```

`vite.config.ts` puts `hozo()` first, before the plugins that transform the source, and points `css` at `src/theme.css`, the stylesheet with `@import "tailwindcss"` and the project's tokens. `src/routeTree.gen.ts` is written by TanStack Router's plugin; it is committed so the project type-checks before its first run.

## How it runs in StackBlitz

StackBlitz runs Node inside the browser, where a native addon cannot load. `@hozo/compiler` falls back to `@hozo/compiler-wasm32-wasi`, the same compiler built for WebAssembly. StackBlitz's installer skips that package, so the `stackblitz.startCommand` in `package.json` installs it before `npm run dev`. On your machine, npm installs the native build for your platform instead, and that command is not used.

This directory's `@hozo/*` versions are written by `scripts/template-metadata.mjs` in the Hozo repository at each release, and `scripts/templates.test.mjs` checks that it installs what the guide installs.
