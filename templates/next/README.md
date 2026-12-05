# Hozo + Next.js

The project the [Next.js guide](https://iray-tno.github.io/hozo/docs/getting-started/next/) sets up, ready to run: Next.js with the App Router, React and Hozo, with every package from npm. The page is a server component, so its heading and paragraph arrive as HTML with compiled classes; only the counter is a client component.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/next)

## On your machine

```sh
npx degit iray-tno/hozo/templates/next my-app
cd my-app
npm install
npm run dev
```

`next.config.ts` wraps the config with `withHozo`, and `css` points at `src/theme.css`, the stylesheet with `@import "tailwindcss"` and the project's tokens. Nothing imports that file: Hozo reads it.

## How it runs in StackBlitz

StackBlitz runs Node inside the browser, where a native addon cannot load. `@hozo/compiler` falls back to `@hozo/compiler-wasm32-wasi`, the same compiler built for WebAssembly. StackBlitz's installer skips that package, so the `stackblitz.startCommand` in `package.json` installs it before `npm run dev -- --webpack`. Webpack, because Turbopack needs native bindings and Next.js has no WebAssembly build of it; Hozo works with either bundler. On your machine, npm installs the native build for your platform instead, and that command is not used.

This directory's `@hozo/*` versions are written by `scripts/template-metadata.mjs` in the Hozo repository at each release, and `scripts/templates.test.mjs` checks that it installs what the guide installs.
