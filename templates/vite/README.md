# Hozo + Vite

The project the [Vite guide](https://iray-tno.github.io/hozo/docs/getting-started/vite/) builds, ready to run: React, Vite 8 and Hozo, with every package from npm.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/vite)

## On your machine

```sh
npx degit iray-tno/hozo/templates/vite my-app
cd my-app
npm install
npm run dev
```

## How it runs in StackBlitz

StackBlitz runs Node inside the browser, where a native addon cannot load. `@hozo/compiler` then falls back to `@hozo/compiler-wasm32-wasi`, the same compiler built for WebAssembly. Compiles are about half as fast there. StackBlitz's installer skips that package, so the `stackblitz.startCommand` in `package.json` installs it before `npm run dev`. On your machine, npm installs the native build for your platform instead, and that command is not used.

This directory is kept in step with the guide by `scripts/templates.test.mjs` in the Hozo repository, and its `@hozo/*` versions are written by `scripts/template-metadata.mjs` at each release.
