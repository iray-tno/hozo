# Hozo + Astro

The project the [Astro guide](https://iray-tno.github.io/hozo/docs/getting-started/astro/) builds, ready to run: Astro, React and Hozo, with every package from npm. The page renders a Hozo heading and paragraph at build time, with no client JavaScript.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/astro)

## On your machine

```sh
npx degit iray-tno/hozo/templates/astro my-app
cd my-app
npm install
npm run dev
```

Run `npm run build` to generate the static site, then `npm run preview` to serve it.

## How it runs in StackBlitz

StackBlitz runs Node inside the browser, where a native addon cannot load. `@hozo/compiler` falls back to `@hozo/compiler-wasm32-wasi`, the same compiler built for WebAssembly. StackBlitz's installer skips that package, so the `stackblitz.startCommand` in `package.json` installs it before `npm run dev`. On your machine, npm installs the native build for your platform instead, and that command is not used.

This directory is kept in step with the guide by `scripts/templates.test.mjs` in the Hozo repository, and its `@hozo/*` versions are written by `scripts/template-metadata.mjs` at each release.
