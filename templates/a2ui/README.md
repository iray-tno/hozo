# Hozo + A2UI

An agent's UI drawn with your own components. The agent sends [A2UI](https://github.com/a2ui-project/a2ui) v1.0 messages, and `@hozo/a2ui` renders them with `@hozo/ui`. React, Vite 8 and Hozo, with every package from npm, and no backend or API key.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/a2ui)

## On your machine

```sh
npx degit iray-tno/hozo/templates/a2ui my-agent-ui
cd my-agent-ui
npm install
npm run dev
```

## What happens

1. The agent streams a booking form as JSONL.
2. You fill it in. Its `@checks` run in the browser, so an empty name is caught without asking the agent.
3. **Book** sends the agent an action with the values you entered, and the agent replaces the form with a confirmation.

| File | What it does |
| --- | --- |
| `src/App.tsx` | Creates the store, feeds it the agent's stream and renders `<A2uiSurface />` |
| `src/agent.ts` | Stands in for the agent. Replace `askAgent` with a request to yours: `consumeA2uiStream` also takes the `body` of a `fetch()` response |
| `src/theme.css` | The tokens. Redefine one below the import, such as `--color-hozo-accent`, and every component that uses it follows |

## Connect your agent

The components are Hozo's own catalog, so the agent needs this schema in its prompt or its structured output:

```sh
npx @hozo/cli spec a2ui --format json
```

If your agent already writes for A2UI's own Basic Catalog, install `@hozo/svg` and register that catalog too: `catalogs: [...a2uiBasicCatalogs, hozoUiCatalog]`, with `a2uiBasicCatalogs` from `@hozo/a2ui/basic`.

The [A2UI guide](https://iray-tno.github.io/hozo/docs/renderers/a2ui/) covers SSE, charts, adding your own components and React Native.

## How it runs in StackBlitz

StackBlitz runs Node inside the browser, where a native addon cannot load. `@hozo/compiler` then falls back to `@hozo/compiler-wasm32-wasi`, the same compiler built for WebAssembly, and compiles there are about half as fast. StackBlitz's installer skips that package, so the `stackblitz.startCommand` in `package.json` installs it before `npm run dev`. On your machine, npm installs the native build for your platform instead, and that command is not used.

Its `@hozo/*` versions are written by `scripts/template-metadata.mjs` in the Hozo repository at each release.
