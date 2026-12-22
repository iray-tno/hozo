# @hozo/a2ui

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/charts@0.10.1
  - @hozo/core@0.10.1
  - @hozo/ui@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/core@0.10.0
  - @hozo/ui@0.10.0
  - @hozo/charts@0.10.0

## 0.9.0

### Patch Changes

- [#2787](https://github.com/iray-tno/hozo/pull/2787) [`44e73cc`](https://github.com/iray-tno/hozo/commit/44e73cc8e18ee57dfbecbad1dc580436858a17e5) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a chart's axis text and lines take the surrounding text colour when `textColor` is not given, as they do on the Web: the colour a `text-*` class on an enclosing `View` gives its text, in dark mode too. They were always black. A2UI's charts draw their title, axes and empty states in the theme's text colours.

- [#2776](https://github.com/iray-tno/hozo/pull/2776) [`f9d8118`](https://github.com/iray-tno/hozo/commit/f9d81187eb9005863a21041baf34873e1f23080f) Thanks [@iray-tno](https://github.com/iray-tno)! - `next build` no longer stops on two type errors in a new `create-next-app` project. `withHozo` accepts a config annotated `NextConfig`, as `create-next-app` writes it, and the source of `@hozo/a2ui/catalog` type-checks with TypeScript 5.
- Updated dependencies [[`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad), [`44e73cc`](https://github.com/iray-tno/hozo/commit/44e73cc8e18ee57dfbecbad1dc580436858a17e5), [`21c9c46`](https://github.com/iray-tno/hozo/commit/21c9c46b0b1d5aae95d6a7f2c557247b546429ad), [`49d8611`](https://github.com/iray-tno/hozo/commit/49d8611af0b9feaea55e57e1fa69441a90c69789), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`d4e13c8`](https://github.com/iray-tno/hozo/commit/d4e13c8691a08555e28e0fcd3949c64e453f85fd), [`784eed3`](https://github.com/iray-tno/hozo/commit/784eed3d11654c697fd37245ea46c1cc24b2dc93)]:
  - @hozo/core@0.9.0
  - @hozo/charts@0.9.0
  - @hozo/ui@0.9.0

## 0.8.0

### Minor Changes

- [#2602](https://github.com/iray-tno/hozo/pull/2602) [`b2fc57e`](https://github.com/iray-tno/hozo/commit/b2fc57e06daacda88ec79416c013c3ed355f60a2) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `DateTimeInput` (civil ISO-8601 `date` / `time` / `datetime` adapter over `@hozo/ui` `DatePicker` / `TimePicker` / `DateTimePicker`), `Accordion`, and `Modal` (backed by `@hozo/ui` `Dialog` with optional two-way `open` binding and Native `restoreFocusTo`) to `@hozo/a2ui`.

- [#2590](https://github.com/iray-tno/hozo/pull/2590) [`c5b141a`](https://github.com/iray-tno/hozo/commit/c5b141a3da56ef0bb0d252e227f55188625766df) Thanks [@iray-tno](https://github.com/iray-tno)! - Publish `@hozo/a2ui` with the DOM-free A2UI v1.0 (+ v0.9.1) store and `<A2uiSurface />` renderer, JSX-free `@hozo/a2ui/schemas` export, and source-distributed `@hozo/a2ui/catalog` backed by `@hozo/ui` for Web and React Native.

- [#2602](https://github.com/iray-tno/hozo/pull/2602) [`b982bf9`](https://github.com/iray-tno/hozo/commit/b982bf95648b058b0ba5b281dc88e0329f53e156) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `TextArea`, `Select`, `MultiSelect`, and `Slider` semantic catalog components backed by `@hozo/ui`, synced with `packages/ui/spec.json`, with inline `checks` and Web/Native parity.

- [#2602](https://github.com/iray-tno/hozo/pull/2602) [`5c0467c`](https://github.com/iray-tno/hozo/commit/5c0467c750c19d7e5778645f9630a263373fbe38) Thanks [@iray-tno](https://github.com/iray-tno)! - Add DOM-free JSONL and SSE streaming parsers (`createA2uiJsonlParser`, `createA2uiSseParser`, `consumeA2uiStream`), catalog extension helpers (`extendA2uiCatalog`, `extendA2uiSchemaCatalog`), wider `A2uiWritableValue` support (arrays and `null`), and tree-scoped `validateSurface` traversal.

- [#2716](https://github.com/iray-tno/hozo/pull/2716) [`3dfc4d5`](https://github.com/iray-tno/hozo/commit/3dfc4d5660281259eb6649cb1e5376ab6b189e2a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add LineChart and PieChart (including a donut variant) to the optional A2UI charts catalog. A share chart rejects gaps and negative values rather than omitting them from its total.

- [#2715](https://github.com/iray-tno/hozo/pull/2715) [`42c11f4`](https://github.com/iray-tno/hozo/commit/42c11f43dd78adc6f000deee607a07d637b0c1a3) Thanks [@iray-tno](https://github.com/iray-tno)! - Add an opt-in BarChart catalog at `@hozo/a2ui/charts` and a schema-only entry at `@hozo/a2ui/charts/schemas`. The default UI catalog does not require `@hozo/charts`.

### Patch Changes

- [#2610](https://github.com/iray-tno/hozo/pull/2610) [`80ddba4`](https://github.com/iray-tno/hozo/commit/80ddba409dd4e8b4946e7f3be5ebfd8ed1438e8c) Thanks [@iray-tno](https://github.com/iray-tno)! - Deduplicate `exportCatalogJsonSchema` output with JSON Schema 2020-12 `$defs` / `$ref` via Zod 4's multi-schema registry (shrinking the 19-component `@hozo/ui` catalog schema by ~79%, from ~101 KB to ~21 KB), and dereference/subset `$defs` in `hozo spec a2ui`.

- [#2607](https://github.com/iray-tno/hozo/pull/2607) [`4b4274a`](https://github.com/iray-tno/hozo/commit/4b4274a3a3a9a759dba812b93dfc11dee9ccee59) Thanks [@iray-tno](https://github.com/iray-tno)! - Fix React Native typechecking for `Modal` focus-restoration refs (`ModalOpenerRef` inferred from `Dialog`'s `restoreFocusTo`) and route internal `zod@4` imports to CommonJS under the `react-native` condition (`#zod`) so bare React Native projects bundle `@hozo/a2ui` with Metro out of the box.

- [#2732](https://github.com/iray-tno/hozo/pull/2732) [`5c54dc9`](https://github.com/iray-tno/hozo/commit/5c54dc97f803d18e357656f63677934a8ecb03fd) Thanks [@iray-tno](https://github.com/iray-tno)! - Show numbers, including zero, when A2UI Text reads a numeric field from the data model. Previously these bindings rendered blank on Web and Native.
- Updated dependencies [[`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81), [`c0a7cc1`](https://github.com/iray-tno/hozo/commit/c0a7cc1be57f70f8248c5aa21935d3f450cef6ad), [`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06), [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020), [`eacd641`](https://github.com/iray-tno/hozo/commit/eacd641e0aaf9d496ab306bbc50db028a5a3559a), [`4d391e8`](https://github.com/iray-tno/hozo/commit/4d391e8a7b97a4af52009fa92badad13cdbc00b5), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d), [`f3a4245`](https://github.com/iray-tno/hozo/commit/f3a424591ea90ebe49be4c9aaf8eaa9470aa1846), [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4), [`d61b4c5`](https://github.com/iray-tno/hozo/commit/d61b4c59c22f48f71fdc04e2a63102162d7bd155), [`43bf9f3`](https://github.com/iray-tno/hozo/commit/43bf9f3ac788e26a64d4761cebd43ef88df9f75e), [`f002c79`](https://github.com/iray-tno/hozo/commit/f002c7984f5e769001aefeb04bb16d8ff98ba803), [`703c0be`](https://github.com/iray-tno/hozo/commit/703c0be31dc8f3fcf638b90dc0b6f9064e3edc7d), [`75e1d13`](https://github.com/iray-tno/hozo/commit/75e1d1351a6bea6af62138d50e79e99efdfefaa8), [`2709bf6`](https://github.com/iray-tno/hozo/commit/2709bf635bc44544a63e1a4ce6914742de76bb63), [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2), [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f), [`e0d46ad`](https://github.com/iray-tno/hozo/commit/e0d46ad7043e164f08ecda8e0cc61ac2f036728d), [`8d4b3a4`](https://github.com/iray-tno/hozo/commit/8d4b3a415e3f8ca642646ac2af08511d1ea6d81c)]:
  - @hozo/core@0.8.0
  - @hozo/ui@0.8.0
  - @hozo/charts@0.8.0
