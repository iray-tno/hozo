# `@hozo/a2ui`

<!-- generated: package-stability -->
> **Stable.** A breaking change comes only in a minor release, and the changelog says what to do about it. `@hozo/a2ui/basic` is experimental: A2UI's own Basic Catalog is new here. This includes the entries below it. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

DOM-free [A2UI](https://github.com/a2ui-project/a2ui) v1.0 (+ v0.9.1) renderer, strict Zod 4 protocol schemas, and semantic `@hozo/ui` component catalog for both **Web and React Native**.

## Entry points

- **`@hozo/a2ui`** — DOM-free reactive store (`createA2uiStore`), catalog builders (`defineA2uiCatalog`, `defineA2uiComponent`, `extendA2uiCatalog`), protocol schemas & JSON Pointer helpers, function evaluators, JSONL/SSE streaming parsers (`createA2uiJsonlParser`, `createA2uiSseParser`, `consumeA2uiStream`), and `<A2uiSurface />`. Uses only React (`useSyncExternalStore`, `createElement`, `Fragment`) and `zod` — zero DOM globals, zero Custom Elements, zero `react-dom`.
- **`@hozo/a2ui/schemas`** — JSX-free and React-free strict Zod 4 schemas (`hozoUiSchemaCatalog`, `HOZO_A2UI_CATALOG_ID`, `extendA2uiSchemaCatalog`, and `exportCatalogJsonSchema`) for CLIs, backend validators, and agent system prompts.
- **`@hozo/a2ui/basic`** — A2UI's own Basic Catalog, drawn the same way, for an agent you do not control. See [below](#a2uis-basic-catalog).
- **`@hozo/a2ui/catalog`** — Source-distributed `@hozo/ui` semantic catalog (`hozoUiCatalog`). Like `@hozo/ui`, it is compiled by your own Web (`@hozo/vite`, `@hozo/next`) or Native (`@hozo/metro`) Hozo build against your project's theme.

## Example

[Open it in StackBlitz](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/a2ui), or create it with `npm create hozo@latest my-agent-ui -- --template a2ui`: a booking form streamed from a stand-in agent, in two short source files.

## Install

```sh
npm install @hozo/a2ui @hozo/ui @hozo/core
```

The app also needs one Hozo build integration, because the components are compiled in your project. Set up [Vite](https://iray-tno.github.io/hozo/docs/getting-started/vite/), [Next.js](https://iray-tno.github.io/hozo/docs/getting-started/next/) or [Metro, for Expo and React Native](https://iray-tno.github.io/hozo/docs/getting-started/metro/) first. **Without one, a Web build still succeeds, but the components have no styles.**

In an Expo or Next.js project, also set `compilerOptions.allowImportingTsExtensions` to `true` in `tsconfig.json`; otherwise `tsc` reports TS5097 in the packages' source. Vite's starter already has it.

## Usage

Import `@hozo/ui`'s theme after Tailwind in the stylesheet Hozo reads; without it the components have no colours of their own:

```css
@import "tailwindcss";
@import "@hozo/ui/theme.css";
```

```tsx
import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'

const store = createA2uiStore({
  catalogs: [hozoUiCatalog],
  // Replace these two with your app's own functions.
  onAction: (action) => console.log(action),
  onError: (error) => console.error(error),
})

// What an agent sends. One message creates the surface and its components.
store.processMessages([
  {
    version: '1.0',
    createSurface: {
      surfaceId: 'main',
      catalogId: hozoUiCatalog.id,
      components: [
        { id: 'root', component: 'Card', children: ['body'] },
        { id: 'body', component: 'Stack', children: ['question', 'approve'] },
        { id: 'question', component: 'Text', text: 'Ship **0.8.0**?' },
        {
          id: 'approve',
          component: 'Button',
          label: 'Approve',
          action: { event: { name: 'approve' } },
        },
      ],
    },
  },
])

export function AgentPanel() {
  return <A2uiSurface store={store} surfaceId="main" />
}
```

Pressing **Approve** calls `onAction`. A message the catalog does not accept changes nothing on screen and calls `onError`.

## Catalog and protocol features

- **23 semantic components** backed by `@hozo/ui` and `@hozo/core`: `Stack`, `Card`, `Text` (with safe Markdown), `Alert`, `Badge`, `Separator`, `Progress`, `Spinner`, `Table`, `Tabs`, `Accordion`, `Modal`, `Button`, `TextField`, `TextArea`, `NumberInput`, `Select`, `MultiSelect`, `Slider`, `DateTimeInput`, `CheckBox`, `Switch`, and `RadioGroup`.
- **Client-side validation (`@checks`, or `checks` in v0.9.1)** on `TextField`, `TextArea`, `NumberInput`, `Select`, `MultiSelect`, `Slider`, `DateTimeInput`, `CheckBox`, `Switch`, and `RadioGroup` with 9 built-in functions (`and`, `or`, `not`, `required`, `regex`, `length`, `numeric`, `email`, `formatString`) and tree-scoped `store.validateSurface(surfaceId, rootId?)`.
- **Both protocol versions as written**: v0.9.1's `{ call, args }` functions and v1.0's `@call` and `@index` are read, and each reply carries the version of the surface it answers. `createSurface.theme` and `metadata` are accepted and not used: the look comes from your Hozo theme.
- **`sendDataModel`**: when `createSurface.sendDataModel` is `true`, dispatched actions include a cloned snapshot of the surface's `dataModel`.
- **DOM-free JSONL / SSE streaming**: `createA2uiJsonlParser`, `createA2uiSseParser`, and `consumeA2uiStream(store, source, { format, signal })` work identically across Web, Node, and React Native (Hermes).
- **Functions per catalog**: give `defineA2uiCatalog` or `extendA2uiCatalog` a `functions` table to add your own. A call names another registered catalog with `catalogId`. An action can run one with `functionCall`, which sends the agent nothing. A catalog without a table has the 9 above.
- **Catalog extension**: layer domain-specific components onto `hozoUiCatalog` and `hozoUiSchemaCatalog` with `extendA2uiCatalog` / `extendA2uiSchemaCatalog`.

## Not the Basic Catalog

Hozo's catalog is its own, not A2UI's [Basic Catalog](https://github.com/a2ui-project/a2ui/tree/main/catalogs/basic). The two share the protocol but not the component names and props: Hozo has one `Stack` where the Basic Catalog has `Row` and `Column`, for example. An agent written for the Basic Catalog does not work with `hozoUiCatalog` as it is: register the Basic Catalog too (below), or give the agent Hozo's schema (below) and have it send `HOZO_A2UI_CATALOG_ID` as the `catalogId`. A surface that names a catalog the store does not have is not drawn, and `onError` receives `UNKNOWN_CATALOG`.

## A2UI's Basic Catalog

`@hozo/a2ui/basic` draws A2UI's own [Basic Catalog](https://github.com/a2ui-project/a2ui/tree/main/catalogs/basic) with the same `@hozo/ui` look, for an agent you do not control. Register it beside Hozo's; each surface says which one it wants.

```ts
import { createA2uiStore } from '@hozo/a2ui'
import { a2uiBasicCatalogs } from '@hozo/a2ui/basic'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'

const store = createA2uiStore({ catalogs: [...a2uiBasicCatalogs, hozoUiCatalog] })
```

Install `@hozo/svg` in the app, and `react-native-svg` on Native: the catalog draws its icons with them.

It is a list because v1.0 and v0.9.1 give their Basic Catalog different ids. `createA2uiBasicCatalogs({ locale, openUrl, labels, icons })` sets the language of numbers and dates, what opens a link, the few words the catalog adds itself, such as the `Close` of a `Modal`, and your own drawing for any icon name.

All 18 components and 14 functions are there. `Video` and `AudioPlayer` are links until the app adds players, because those need Expo packages on Native. Install `@hozo/media`, and `expo-video` and `expo-audio` on Native, then:

```ts
import { createA2uiBasicCatalogs } from '@hozo/a2ui/basic'
import { a2uiBasicMedia } from '@hozo/a2ui/basic/media'

const catalogs = createA2uiBasicCatalogs({ media: a2uiBasicMedia })
```

`@hozo/a2ui/basic/schemas` has the schemas alone.

The address of a picture or a clip comes from the agent. Only `https:`, `http:`, relative and `data:` media addresses (not SVG) are requested; any other shows nothing.

## Exporting the catalog schema for an agent

```ts
import { exportCatalogJsonSchema, hozoUiSchemaCatalog } from '@hozo/a2ui/schemas'

const jsonSchema = exportCatalogJsonSchema(hozoUiSchemaCatalog)
```

Or export the same JSON Schema 2020-12 catalog from the CLI, in a project that has `@hozo/a2ui` installed. It loads neither React nor the compiler addon:

```sh
npx @hozo/cli spec a2ui --format json
```

Every component schema enforces `.strict()` (`additionalProperties: false`) and omits raw `className` and `style` props, so an agent chooses component meaning and bounded design-system tokens without stepping outside your Hozo theme.

## Optional charts

Install `@hozo/charts` alongside `@hozo/a2ui` in the app. On Native, declare
`react-native-svg` in the app too and rebuild it. Neither dependency is needed
to export `hozoChartsSchemaCatalog` from `@hozo/a2ui/charts/schemas` with
`exportCatalogJsonSchema`, or to keep using the default UI catalog.

The extended catalog includes the UI components. Register it and send its ID:

```ts
import { createA2uiStore } from '@hozo/a2ui'
import { hozoChartsCatalog } from '@hozo/a2ui/charts'

const store = createA2uiStore({ catalogs: [hozoChartsCatalog] })
store.processMessage({
  version: '1.0',
  createSurface: {
    surfaceId: 'sales',
    catalogId: hozoChartsCatalog.id,
    components: [{
      id: 'root', component: 'BarChart', title: 'Monthly orders',
      rows: { '@path': '/months' },
      x: { key: 'month', label: 'Month' },
      series: [{ key: 'orders', label: 'Orders' }],
    }],
    dataModel: { months: [{ month: 'Jan', orders: 12 }, { month: 'Feb', orders: 18 }] },
  },
})
```

`rows` also accepts the array inline. For `BarChart` and `LineChart`, use up to 50 rows and 1–4 series, with
distinct keys. Each category is nonblank text; each selected value is a finite
number or `null` for a gap. Lines connect categories in row order.

Use `PieChart` for shares of a whole. It takes `category` and `value` instead
of `x` and `series`. Omit `variant` for a pie or choose `"donut"` for a ring:

```json
{
  "id": "root", "component": "PieChart", "title": "Orders by channel",
  "variant": "donut",
  "category": { "key": "channel", "label": "Channel" },
  "value": { "key": "orders", "label": "Orders" },
  "rows": [{ "channel": "Web", "orders": 12 }, { "channel": "Shop", "orders": 18 }]
}
```

Supply up to six categories, each with a nonnegative number. A zero stays in
the table without a slice. An all-zero total shows “No positive values” instead
of a chart. Negative values, gaps and overflowing totals are invalid.

The title names the chart and its accessible table.
Two charts with different IDs can read the same path: `updateDataModel` updates
both, but inspecting a value does not write to the model. If an update loses a
column, only charts reading that column show “Invalid chart data”. Missing
paths wait for data and empty arrays show “No data”.

### Choose a bar to see its detail

Add `rowKey`, `selectionLabel` and `selection` together to a `BarChart`. The
picker sits below the chart and its full data table. Choosing an option
immediately shows a one-row detail table, without waiting for an agent.

```json
{
  "id": "sales",
  "component": "BarChart",
  "title": "Monthly orders",
  "rows": { "@path": "/months" },
  "x": { "key": "month", "label": "Month" },
  "series": [{ "key": "online", "label": "Online" }],
  "rowKey": "id",
  "selectionLabel": "Choose a month and channel",
  "selection": { "@path": "/salesChoice" },
  "action": { "event": { "name": "inspect", "context": { "choice": { "@path": "/salesChoice" } } } }
}
```

For a row like `{"id":"2026-01","month":"Jan","online":12}`, choosing
“Jan — Online: 12” writes `["2026-01","online"]` (row ID, series key)
before sending one `inspect` event. Omit `action` for local selection only.
Inspecting the plot by pointer, arrow keys or a screen reader never commits
a choice. An agent can update the rows or selection without sending an event back.

Use unique, nonblank string IDs and separate absolute paths for bound rows
and selection. Two charts sharing rows need different selection paths for
independent details. Reordering rows preserves the choice. A missing ID,
unknown series or null value hides the detail without rewriting the model;
zero is selectable. Duplicate IDs invalidate the selectable chart.
Line, Pie and Donut remain read-only.

## React Native note

`@hozo/a2ui` routes its internal `zod@4` dependency to CommonJS under the `react-native` condition so both Expo and bare React Native projects bundle out of the box with no extra Babel configuration. If your own application code imports `zod@4` directly with ESM `import` under `@react-native/babel-preset` (for example, to define custom schemas with `extendA2uiCatalog`), enable `@babel/plugin-transform-export-namespace-from` in `babel.config.js`.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
