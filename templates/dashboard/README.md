# Hozo dashboard

A sales dashboard built with Hozo's published packages: KPI cards with sparklines, three charts, a table of recent orders, an order form in a dialog and a settings form. React, Vite 8 and Hozo, with every package from npm, and no backend: the data is in `src/data.ts`.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard)

## On your machine

```sh
npx degit iray-tno/hozo/templates/dashboard my-dashboard
cd my-dashboard
npm install
npm run dev
```

## What it uses

| File | Packages | What to look at |
| --- | --- | --- |
| `src/App.tsx` | `@hozo/charts`, `@hozo/ui`, `@hozo/core` | `LineChart`, `DonutChart`, `BarChart` and `Sparkline`; `Card`, `SegmentedControl`, `Badge`, `Dialog`; a `Table` from the semantic primitives |
| `src/OrderForm.tsx` | `@hozo/ui`, `@hozo/form` | `Form`, `Field`, `Input`, `NativeSelect`, `RadioGroup`, `DatePicker`, `Checkbox` and `TextArea`, with errors shown after the first submit |
| `src/ReportSettings.tsx` | `@hozo/ui`, `@hozo/form` | `Switch`, a mixed-state `Checkbox` over its children, and a `Field` that is required only while the switch is on |
| `src/theme.css` | `@hozo/ui` | The tokens. Redefine one below the import, such as `--color-hozo-accent`, and every component that uses it follows |

Every component is compiled by Hozo, so the page is HTML elements and one stylesheet. The charts and forms can be used with a keyboard and a screen reader: a chart is one tab stop that the arrow keys move through, with its data as a table, and a field's error is part of what a screen reader reads for it. `Form` will not submit past a field marked invalid; it moves focus to the first one instead.

The colours follow the system's light or dark setting.

## How it runs in StackBlitz

StackBlitz runs Node inside the browser, where a native addon cannot load. `@hozo/compiler` then falls back to `@hozo/compiler-wasm32-wasi`, the same compiler built for WebAssembly, and compiles there are about half as fast. StackBlitz's installer skips that package, so the `stackblitz.startCommand` in `package.json` installs it before `npm run dev`. On your machine, npm installs the native build for your platform instead, and that command is not used.

Its `@hozo/*` versions are written by `scripts/template-metadata.mjs` in the Hozo repository at each release, and `scripts/templates.test.mjs` checks that it declares every package it imports.
