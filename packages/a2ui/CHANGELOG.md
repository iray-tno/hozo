# @hozo/a2ui

## 0.12.0

### Patch Changes

- Updated dependencies [[`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5), [`e2e6f88`](https://github.com/iray-tno/hozo/commit/e2e6f885bc1b7e415315af321abacf899eb9687d), [`d791c49`](https://github.com/iray-tno/hozo/commit/d791c4934670f100d97118d7214584dd59a04b79), [`1babcdf`](https://github.com/iray-tno/hozo/commit/1babcdfb2bfc52876c8f7e729d1b71b9927d4474), [`9e2a70c`](https://github.com/iray-tno/hozo/commit/9e2a70ceead9c036599d430d2305babffdeaa3ca), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af), [`737a0ea`](https://github.com/iray-tno/hozo/commit/737a0ea9bca94b8e0f1bbebda1e399608468f8db), [`05b8e7a`](https://github.com/iray-tno/hozo/commit/05b8e7a77317a590daa1da658ac5793c5e3621ba), [`9a00ae2`](https://github.com/iray-tno/hozo/commit/9a00ae2bc2732b10c61b6f40bf0cf2910363d125), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`a412020`](https://github.com/iray-tno/hozo/commit/a412020828fe5af797138d641162e012ad0870d5), [`d69b0f8`](https://github.com/iray-tno/hozo/commit/d69b0f808b22e167c4b7bbd50e9005e602715d70), [`d9f6017`](https://github.com/iray-tno/hozo/commit/d9f6017e4fd78e25d372c49a66045a4d6d0797fc), [`7a8ef30`](https://github.com/iray-tno/hozo/commit/7a8ef30854660d79c81877a7183c663023802dee), [`9631c57`](https://github.com/iray-tno/hozo/commit/9631c573c20a50ab06dac6f13804fb350ce936ca), [`1c8d820`](https://github.com/iray-tno/hozo/commit/1c8d820f35180d86ea8a379fffab74e7a6d018c6)]:
  - @hozo/core@0.12.0
  - @hozo/ui@0.12.0
  - @hozo/charts@0.12.0
  - @hozo/media@0.12.0
  - @hozo/svg@0.12.0

## 0.11.0

### Minor Changes

- [#2920](https://github.com/iray-tno/hozo/pull/2920) [`54ccd8d`](https://github.com/iray-tno/hozo/commit/54ccd8d8e49d8530cf9e3bbfa6fdc69fe7b88700) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `@hozo/a2ui/basic`, A2UI's own Basic Catalog drawn with `@hozo/ui` on the Web and React Native, so an agent written for it works without changes. Register `a2uiBasicCatalogs` beside `hozoUiCatalog`. It draws all 18 components and runs all 14 functions, for v1.0 and v0.9.1. Its icons are drawn with `@hozo/svg`, now an optional peer: install it, and `react-native-svg` on Native, to use this entry.
  
  `Video` and `AudioPlayer` are links until the app passes `media: a2uiBasicMedia`, from `@hozo/a2ui/basic/media`, to `createA2uiBasicCatalogs`. That entry plays them in place with `@hozo/media`, another optional peer, which needs `expo-video` and `expo-audio` on Native.
  
  For presenters of your own: `write` now returns whether the prop was bound to data, and `componentName(id)` says which component an id is.

- [#2917](https://github.com/iray-tno/hozo/pull/2917) [`93892c2`](https://github.com/iray-tno/hozo/commit/93892c237a515e63079f064da7479cee3bdc39a0) Thanks [@iray-tno](https://github.com/iray-tno)! - Functions now belong to a catalog. `defineA2uiCatalog`, `extendA2uiCatalog` and the schema-only catalogs take a `functions` table, a call can name another registered catalog with `catalogId`, and an action can run a function with `functionCall`. A catalog without a table keeps Hozo's nine functions.
  
  `FunctionCallSchema` on its own now checks only the shape of a call. The store checks the name and arguments against the catalog when a message arrives, and reports them as `VALIDATION_FAILED` as before. `A2uiAction` is now a union of `event` and `functionCall`, and a custom function's `run` receives a second argument.

- [#2915](https://github.com/iray-tno/hozo/pull/2915) [`c34b328`](https://github.com/iray-tno/hozo/commit/c34b3283e4f3aaafe9c2c2616520a8ec4dbb7bbb) Thanks [@iray-tno](https://github.com/iray-tno)! - Read A2UI messages as v1.0 and v0.9.1 write them. These were refused before, even with Hozo's own catalog: v1.0's `@checks`, checks without a `message`, `@index`, and `createSurface.metadata`; v0.9.1's `{ call, args }` functions and `createSurface.theme`. Replies and errors now carry the version of the surface they answer, where they always said `1.0`.
  
  `checks` is still accepted in both versions, but the exported schema now tells agents `@checks`. If you read a component's checks from Hozo's Zod schemas or the exported JSON Schema, use the new name. `CheckRule.message` is now optional, and the `version` of a reply is typed as `ProtocolVersion`.

### Patch Changes

- [#2837](https://github.com/iray-tno/hozo/pull/2837) [`06c421a`](https://github.com/iray-tno/hozo/commit/06c421a8532dd4b6a4a5fab6e6f8cd9155a39bf5) Thanks [@iray-tno](https://github.com/iray-tno)! - Add an optional boolean `wrap` prop to `@hozo/a2ui`'s `Stack` schema (defaulting horizontal `direction: "row"` stacks to `wrap: true` via `flex-wrap`) so agent-generated headers and button rows do not overflow narrow cards, and stack the landing A2UI playground panes vertically so the live surface fits cleanly inside the docs column.

- [#2838](https://github.com/iray-tno/hozo/pull/2838) [`2266d8a`](https://github.com/iray-tno/hozo/commit/2266d8a703ff212adc101ab37c6ec7d4e2f6b652) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Progress`, `Spinner`, `NumberInput`, and `Table` to `@hozo/a2ui` (`hozoUiSchemaCatalog` and `hozoUiCatalog`, 23 strict semantic components total), backed by `@hozo/ui` on both Web and React Native.

- [#2943](https://github.com/iray-tno/hozo/pull/2943) [`cd6c333`](https://github.com/iray-tno/hozo/commit/cd6c333ff170c6438e32879186fd9290534c57dc) Thanks [@iray-tno](https://github.com/iray-tno)! - Draw a vertical `Separator` as tall as its row. It had no height on the Web under Tailwind's preflight, and one pixel on React Native. The `Separator` in Hozo's A2UI catalog had the same fault on the Web.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a), [`2b09c0c`](https://github.com/iray-tno/hozo/commit/2b09c0ca148bf88100b58305714c39c3945249aa), [`6ae026f`](https://github.com/iray-tno/hozo/commit/6ae026f746c85943de4c85f48c26981c06d004d2), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`0c77093`](https://github.com/iray-tno/hozo/commit/0c770934df12702a5e7d12db4682015f051256e2), [`647e543`](https://github.com/iray-tno/hozo/commit/647e543652fe5ed5179dc95b91eac48604a65bd6), [`e466599`](https://github.com/iray-tno/hozo/commit/e46659991e1c3afb4738e03af704e6824467d3be), [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46), [`482d6fd`](https://github.com/iray-tno/hozo/commit/482d6fd158f8e3a59a107397fdc1ad831748c623), [`e6d8ab0`](https://github.com/iray-tno/hozo/commit/e6d8ab0ac4c9b766c671909f99dfdae024fef60c), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`e09a15b`](https://github.com/iray-tno/hozo/commit/e09a15b5ca00523db0142ead234349f33c23b3d7), [`1c535ae`](https://github.com/iray-tno/hozo/commit/1c535ae412425d2fdee169d550b9b4c3dd4bb664), [`d5b7cd5`](https://github.com/iray-tno/hozo/commit/d5b7cd5b11398f414c46824522280e32e86a4bec), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4), [`2ebaf4c`](https://github.com/iray-tno/hozo/commit/2ebaf4cfdf3d5814cea9a6d1edc044ed69cbf8b6), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b), [`6201369`](https://github.com/iray-tno/hozo/commit/6201369aac17245979651aea27881ce51a373307), [`6df9e89`](https://github.com/iray-tno/hozo/commit/6df9e8964ef019830ae9e1a2a68f0aac0e12250f), [`cd6c333`](https://github.com/iray-tno/hozo/commit/cd6c333ff170c6438e32879186fd9290534c57dc), [`3eedcc0`](https://github.com/iray-tno/hozo/commit/3eedcc048a7cf6a554042bec356b5f03e87460b9)]:
  - @hozo/ui@0.11.0
  - @hozo/core@0.11.0
  - @hozo/charts@0.11.0
  - @hozo/media@0.11.0
  - @hozo/svg@0.11.0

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
