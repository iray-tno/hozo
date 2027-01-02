# @hozo/semantics

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.14.0
  - @hozo/engine@0.14.0
  - @hozo/primitives@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`b446790`](https://github.com/iray-tno/hozo/commit/b4467905f8fee4f3790dea737aa43e208a519bbb), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`59248ee`](https://github.com/iray-tno/hozo/commit/59248ee3c8a932b4bf3ddfa50e2b80c756968e4c), [`d033429`](https://github.com/iray-tno/hozo/commit/d0334290bc0067d49210910825294d7cf3728e40), [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c), [`8e31400`](https://github.com/iray-tno/hozo/commit/8e31400e6032fe5edcf966524682b091c7438a4b), [`541db38`](https://github.com/iray-tno/hozo/commit/541db383b95b7f4bb38f40bfdf735843a38c3477), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/behaviors@0.13.0
  - @hozo/primitives@0.13.0
  - @hozo/engine@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [[`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5), [`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/primitives@0.12.0
  - @hozo/engine@0.12.0
  - @hozo/behaviors@0.12.0

## 0.11.0

### Minor Changes

- [#2950](https://github.com/iray-tno/hozo/pull/2950) [`e6d8ab0`](https://github.com/iray-tno/hozo/commit/e6d8ab0ac4c9b766c671909f99dfdae024fef60c) Thanks [@iray-tno](https://github.com/iray-tno)! - `Markdown` draws tables, with each column aligned as the text asks, instead of showing their source. `<br>` in Markdown breaks a line.
  
  `Table`'s `scrollable` now works on the Web: a table too wide for its container scrolls sideways in a box of its own. Before, the prop reached the `<table>` as an unknown attribute. `TableHead` and `TableCell` in `@hozo/ui` also take `align="center"`.

### Patch Changes

- [#2954](https://github.com/iray-tno/hozo/pull/2954) [`d5b7cd5`](https://github.com/iray-tno/hozo/commit/d5b7cd5b11398f414c46824522280e32e86a4bec) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a button or link in a `TableCell` keeps its own focus for a screen reader. The cell was read as one element, so VoiceOver could not reach the control inside it. In `Markdown`, a table cell with bold text or code is now read with its column's name, and a bold header names the cells under it.

- [#3015](https://github.com/iray-tno/hozo/pull/3015) [`2a1b7e4`](https://github.com/iray-tno/hozo/commit/2a1b7e4a0e8159aa42fabfcbb05a06465909d102) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android, Tab goes through a `Table` row by row and not column by column, and a button that changes the table keeps keyboard focus.

- [#2946](https://github.com/iray-tno/hozo/pull/2946) [`fef7d63`](https://github.com/iray-tno/hozo/commit/fef7d633dd796a7ae390a567246b3a4e3cd66469) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep a `Table` visible on React Native when its contents change. After a change it waited for a layout event that React Native does not repeat for a cell whose size stayed the same, and a table no wider than its columns stayed invisible. Cells are now measured before anything is drawn, so an update no longer blinks either. A cell holding more than text is measured again when its `key` changes.

- [#3012](https://github.com/iray-tno/hozo/pull/3012) [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b) Thanks [@iray-tno](https://github.com/iray-tno)! - `Table` can sort and choose rows. `TableSortHead` is a header that is a button, with `aria-sort` on the Web and the direction in its name on React Native. `useRowSelection` holds which rows are chosen, for the checkboxes `TableSelectHead` and `TableSelectCell` draw. The application puts its own rows in order. A table that uses none of them renders as before.

- [#2947](https://github.com/iray-tno/hozo/pull/2947) [`6201369`](https://github.com/iray-tno/hozo/commit/6201369aac17245979651aea27881ce51a373307) Thanks [@iray-tno](https://github.com/iray-tno)! - Make `@hozo/ui`'s `Table` a real table on React Native. Its rows were all read as the first one, no cell was named with its column, and each column was sized from whichever cell was measured last. Text styles on `Table`, a section or a row now reach the cells inside it, as they do on the Web. Body text was drawn in the platform's default colour instead of the theme's.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`9cc7d7a`](https://github.com/iray-tno/hozo/commit/9cc7d7a20d6070270cb0ec94001d18138fb2e39b), [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b), [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b)]:
  - @hozo/behaviors@0.11.0
  - @hozo/primitives@0.11.0
  - @hozo/engine@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.10.1
  - @hozo/engine@0.10.1
  - @hozo/primitives@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`61abbfe`](https://github.com/iray-tno/hozo/commit/61abbfe509496dc2466ea6b26cac86c7da96ce1e), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0
  - @hozo/primitives@0.10.0
  - @hozo/behaviors@0.10.0

## 0.9.0

### Minor Changes

- [#2790](https://github.com/iray-tno/hozo/pull/2790) [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533) Thanks [@iray-tno](https://github.com/iray-tno)! - `View` and the semantic containers take `inert`, for a subtree that stays on the page but must not be reached: a closed drawer, an off-screen slide, a copy drawn only to be measured. On the Web it is the `inert` attribute. React Native has none, so the compiler writes `pointerEvents="none"` and the props that hide the subtree from TalkBack and VoiceOver; a hardware keyboard can still focus a control inside. A box that is both `aria-hidden` and `inert` no longer gets the `A11Y_HIDDEN_BUT_FOCUSABLE` warning.

### Patch Changes

- [#2801](https://github.com/iray-tno/hozo/pull/2801) [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack no longer counts the rows of a `Table` or `WindowedTable` inside a `FlatList` as items of that list. A cell was read as "Coffee, 1 of 60".

- [#2801](https://github.com/iray-tno/hozo/pull/2801) [`d4e13c8`](https://github.com/iray-tno/hozo/commit/d4e13c8691a08555e28e0fcd3949c64e453f85fd) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack says the shape of a `scrollable` `Table`, "In grid Orders, 3 rows, 2 columns", and then the row and the column as either changes. The column's name is no longer part of a cell's own name there, because TalkBack already says it.
- Updated dependencies [[`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/primitives@0.9.0
  - @hozo/engine@0.9.0
  - @hozo/behaviors@0.9.0

## 0.8.0

### Minor Changes

- [#2688](https://github.com/iray-tno/hozo/pull/2688) [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d) Thanks [@iray-tno](https://github.com/iray-tno)! - `View` and the semantic containers (`Fieldset`, `Section`, `ListItem` and the rest) take `onFocusWithinChange`, called with `true` when focus moves inside and `false` when it leaves. Moving between two fields inside does not call it, so a form section can, for example, hold its validation until the user leaves it. On the Web it is the element's bubbling `focus` and `blur`, composed with any `onFocus`/`onBlur` the element also has; on React Native, where focus events do not bubble, the compiler wraps the children in the store `focus-within:` already counts with.

- [#2688](https://github.com/iray-tno/hozo/pull/2688) [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a) Thanks [@iray-tno](https://github.com/iray-tno)! - `TableRow` takes `onPress`, with the same contract as `ListItem`'s. It is a press anywhere in the row, for a pointer or a finger. A press on a control inside the row stays that control's, so a row that toggles its own checkbox needs no `closest('[role="checkbox"]')` guard. The row stays a row and is not a tab stop. The compiler warns (`A11Y_PRESS_WITHOUT_KEYBOARD`) when a row it can read in full has a row press and no control.
  
  `TableRow` also forwards `ref`, and `TableRow` and `TableCell` now write `testID` and `data-*` props to their elements. A row's spread, such as `@hozo/ui`'s styled `TableRow` writes, now carries `onPress` as the row press. Before, the handler reached the `<tr>` or `<li>` as an unknown prop and never ran.

### Patch Changes

- [#2650](https://github.com/iray-tno/hozo/pull/2650) [`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81) Thanks [@iray-tno](https://github.com/iray-tno)! - `Breadcrumb` takes `linkClassName` and `linkStyle` for its parent links, which it draws itself, so a class such as a focus ring can reach them. The compiler now lowers `Breadcrumb` as a primitive, as it does `Pagination`. On React Native, `linkClassName`'s `hover:`, `active:` and `focus-visible:` follow each link's own state.

- [#2698](https://github.com/iray-tno/hozo/pull/2698) [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed) Thanks [@iray-tno](https://github.com/iray-tno)! - A `ListItem` or `TableRow` whose spread holds both `onPress` and `onClick` now keeps `onClick` and warns once that `onPress` is unused, as the named pair already did. Before, the row press replaced the spread's `onClick` without a word.
- Updated dependencies [[`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`90e359d`](https://github.com/iray-tno/hozo/commit/90e359d0d4b7f0004fef0bf23cf4cd62bdcd47df), [`7e1d91f`](https://github.com/iray-tno/hozo/commit/7e1d91fc3acb60237c0306b1bc1c10da4921990d), [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4), [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc), [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed), [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba), [`7ec236a`](https://github.com/iray-tno/hozo/commit/7ec236a71f8e6255287ada27b656c3bc5690b42b), [`cd260f5`](https://github.com/iray-tno/hozo/commit/cd260f53623d6f05c6ba4cf719fc6726e38d7dd9), [`4e36be3`](https://github.com/iray-tno/hozo/commit/4e36be3602f7143a5912f5a5f060f1159deb09c7), [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c), [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a), [`a8cb00a`](https://github.com/iray-tno/hozo/commit/a8cb00a84315613a541f826b18762e6ae3b94907), [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2), [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f), [`78171d1`](https://github.com/iray-tno/hozo/commit/78171d1ec6b07915a0332588a28cd26bfd4e070d), [`30f1b48`](https://github.com/iray-tno/hozo/commit/30f1b4815a86fd4c56782b3e9fa3f0caa30fb249), [`3c73f23`](https://github.com/iray-tno/hozo/commit/3c73f23ed9911530d4b405f9e05579588212d897)]:
  - @hozo/behaviors@0.8.0
  - @hozo/primitives@0.8.0
  - @hozo/engine@0.8.0

## 0.7.0

### Minor Changes

- [#2520](https://github.com/iray-tno/hozo/pull/2520) [`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f) Thanks [@iray-tno](https://github.com/iray-tno)! - `ListItem` takes an `onPress`: a press anywhere in the row, for a pointer or a finger, while the row stays a `listitem`, is not a tab stop and is not a button its own controls would be nested in. The keyboard and screen-reader path is a control inside the row; a press on that control is the control's and not the row's, on Native by the responder and on the Web by `hozoRowPress`. The compiler warns (`A11Y_PRESS_WITHOUT_KEYBOARD`) when a row it can read in full has a row press and no control.

### Patch Changes

- [#2514](https://github.com/iray-tno/hozo/pull/2514) [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2) Thanks [@iray-tno](https://github.com/iray-tno)! - `View`, `Text`, `Image`, the typography primitives (`Paragraph`, `Heading`, …) and the semantic primitives (`Section`, `List`, `ListItem`, …) now accept `data-*` attributes, as `Button` already did. The compiler already wrote them through to the element; TypeScript now accepts them, and the uncompiled components write them to the DOM as well. On Native they pass through to the host view as before.

- [#2473](https://github.com/iray-tno/hozo/pull/2473) [`2d3ef81`](https://github.com/iray-tno/hozo/commit/2d3ef818a589c83dfa74bd58ba09c801d315ebff) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, using one semantics component no longer loads the rest. `@hozo/semantics` defined its components in its entry, so an app that drew a `Main` or a `Badge` also bundled `Breadcrumb`, `Table`, `Meter` and the disclosure; a screen with one `Main` and one `Badge` drops from 111,848 to 67,377 units of Hozo code in the development bundle.

- [#2516](https://github.com/iray-tno/hozo/pull/2516) [`b34b360`](https://github.com/iray-tno/hozo/commit/b34b36051404c6283aa0dd61fbfff23b3931c725) Thanks [@iray-tno](https://github.com/iray-tno)! - The semantic primitives (`ListItem`, `List`, `Section`, `Article`, …) now accept `ref`, handed to the element they render, as `View` does: a sortable row's `setNodeRef`, a roving-focus list's item refs and scroll-into-view work without dropping to a native `<li>`. The compiled element already carried the ref; TypeScript now accepts it, and the uncompiled components pass it on.
- Updated dependencies [[`10429e5`](https://github.com/iray-tno/hozo/commit/10429e5d7a77a20871d44ac083b0b4d7edcd2606), [`6759f8f`](https://github.com/iray-tno/hozo/commit/6759f8f1affb9cb6f99c7843572f8233882ca6f9), [`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f), [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2), [`9537e9f`](https://github.com/iray-tno/hozo/commit/9537e9fc50b274fdea963cf77156a81e69c13eb9), [`fdbc72e`](https://github.com/iray-tno/hozo/commit/fdbc72ee173d418bcff8612fc776d13edfcc4c63)]:
  - @hozo/primitives@0.7.0
  - @hozo/engine@0.7.0
  - @hozo/behaviors@0.7.0

## 0.6.0

### Minor Changes

- [#2429](https://github.com/iray-tno/hozo/pull/2429) [`f4a6286`](https://github.com/iray-tno/hozo/commit/f4a62860d7c36e781ec71d5fe6146c750f2acdef) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Breadcrumb` to `@hozo/semantics` and the `@hozo/core` facade. Pass parent links and the current page to render a wrapping trail on Web and Native, with the existing Hozo navigation adapter handling link activation.
  
  `@hozo/ui` provides the same trail with themed parent links, current-page text, and separators.

### Patch Changes

- Updated dependencies [[`44a8f8c`](https://github.com/iray-tno/hozo/commit/44a8f8c100cf5bcc5eb2ebd46573891eca4264e9), [`ffba3d5`](https://github.com/iray-tno/hozo/commit/ffba3d5f258b839d78a704f53d608063f799d913), [`bace67a`](https://github.com/iray-tno/hozo/commit/bace67ab73e78d35dce0bf2e0a856f79e807d620), [`dd5e2b0`](https://github.com/iray-tno/hozo/commit/dd5e2b07654c656ec278c16cf7290e65df06471e), [`c511943`](https://github.com/iray-tno/hozo/commit/c511943cdde0aff8deb44af394b79ea88d99710a), [`4d7cd69`](https://github.com/iray-tno/hozo/commit/4d7cd69db6a3cd7aca172c6abfb57aa5272298d9), [`4793350`](https://github.com/iray-tno/hozo/commit/479335089239cb0eb5f6a7814f490af06ca1bc2e), [`9aa5245`](https://github.com/iray-tno/hozo/commit/9aa52454f4332e93409bb6c4a9a7f658398cfad6), [`9fabdd4`](https://github.com/iray-tno/hozo/commit/9fabdd4c0c2b03e7612d26a5ea41890918dd4450), [`09f13ad`](https://github.com/iray-tno/hozo/commit/09f13ad2eddfbd1d76a79533f67057df6cff5569), [`ec0aa3f`](https://github.com/iray-tno/hozo/commit/ec0aa3f460ce508b34d8dfb5429ebe1b0a2c17de), [`514676d`](https://github.com/iray-tno/hozo/commit/514676d9447bf70a5089137bb7f80d9faac71598)]:
  - @hozo/engine@0.6.0
  - @hozo/primitives@0.6.0
  - @hozo/behaviors@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`cf3f4f0`](https://github.com/iray-tno/hozo/commit/cf3f4f0ab1dea633d5709a4a8efd2361de69c7d3), [`e908356`](https://github.com/iray-tno/hozo/commit/e908356bcdacc1810533237abaf9bf061bd1223d)]:
  - @hozo/behaviors@0.5.1
  - @hozo/engine@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [[`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e), [`ba5beaf`](https://github.com/iray-tno/hozo/commit/ba5beaf2fbaff50a5b6bb1595ee156cae9dd5a1c), [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d), [`0001fc4`](https://github.com/iray-tno/hozo/commit/0001fc442e38955770974fb5377002e4deb4b95f), [`ed04074`](https://github.com/iray-tno/hozo/commit/ed04074de82890b87590afb537a0bea99b2751a7), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`052b447`](https://github.com/iray-tno/hozo/commit/052b447351a669a12c5b8ced61bef5d07dc8a604), [`43680e3`](https://github.com/iray-tno/hozo/commit/43680e3643ba9f3f6e01f5c7aa885feb8e5c7b04), [`35cc5c3`](https://github.com/iray-tno/hozo/commit/35cc5c31ce90497de9a6f345e884af2d20a6bc60), [`5c823ee`](https://github.com/iray-tno/hozo/commit/5c823ee87f1996f7011290af68702ef7f19e5388), [`70643e9`](https://github.com/iray-tno/hozo/commit/70643e959d229a75fcdbd1316f9a972efb4a2622), [`3a3a8d5`](https://github.com/iray-tno/hozo/commit/3a3a8d52d64d0d580d9afaa298977c5c33f295f2), [`45eda5b`](https://github.com/iray-tno/hozo/commit/45eda5b451bdf1449c7c16172c03b2a9e743aaa6), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`4f62450`](https://github.com/iray-tno/hozo/commit/4f624503a4fb9f4af6f699f7d2deb55b69a72c36), [`ddd7c73`](https://github.com/iray-tno/hozo/commit/ddd7c73d09768ad8fbcf55c40859729b7271ea1a), [`2d28017`](https://github.com/iray-tno/hozo/commit/2d2801735d14c61193610e74bc6178f15b79d07e), [`cabc969`](https://github.com/iray-tno/hozo/commit/cabc9695ae805afa2c690aebcad5657f76f95eac), [`3f1754a`](https://github.com/iray-tno/hozo/commit/3f1754a523e62dc44ccc3da7294e9510e5203302), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/engine@0.5.0
  - @hozo/behaviors@0.5.0

## 0.4.0

### Minor Changes

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

### Patch Changes

- Updated dependencies [[`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6), [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35), [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1), [`fac2f53`](https://github.com/iray-tno/hozo/commit/fac2f53a7636c7373cf22c4d49fcf5a137bb08ec), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`e4734c8`](https://github.com/iray-tno/hozo/commit/e4734c832c6469edc4ba88a7e09209b2b2ccd29b), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`d5a1a1e`](https://github.com/iray-tno/hozo/commit/d5a1a1ee6a55dd50c6c2f91289a11a8665dd9d74), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950), [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb), [`c4696a4`](https://github.com/iray-tno/hozo/commit/c4696a4660ceb546fc9e29bc18d1fe73979681e5), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`c9a3b4d`](https://github.com/iray-tno/hozo/commit/c9a3b4d61541024c66165c91a4b7e2a75c9a203c), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b), [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134)]:
  - @hozo/behaviors@0.4.0
  - @hozo/engine@0.4.0

## 0.3.0

### Minor Changes

- [#800](https://github.com/iray-tno/hozo/pull/800) [`18a0e93`](https://github.com/iray-tno/hozo/commit/18a0e93cac8a778ca919c23d0ccfe7a65c506ef6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Table`, `TableCaption`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead` and `TableCell`.
  
  - **Web:** they are the table elements themselves, and a header cell is `scope="col"` unless the author says otherwise.
  - **React Native,** which has no table:
    - Each column is as wide as its widest cell, the way the browser's automatic table layout does it. A table is shrink-to-fit by default, shares out the spare room in proportion with `w-full`, shrinks its columns to fit when too wide, or scrolls sideways with `scrollable`.
    - A data cell is read with its column's header ("Price, $12").
    - Each cell carries its row and column for TalkBack.

### Patch Changes

- [#794](https://github.com/iray-tno/hozo/pull/794) [`42d0e77`](https://github.com/iray-tno/hozo/commit/42d0e7772061d498b1bc2a1ae170cea93607ba10) Thanks [@iray-tno](https://github.com/iray-tno)! - `Meter` now draws its bar on React Native: a track, a fill as wide as the amount, and the fill coloured by `low`, `high` and `optimum` the way Chrome colours `<meter>`. Before, Native rendered an empty 80 x 16 box. The author's `className` styles the track. The compiled and uncompiled paths are now one component, `HozoMeter`.

- [#802](https://github.com/iray-tno/hozo/pull/802) [`8a7c8c7`](https://github.com/iray-tno/hozo/commit/8a7c8c73dc20d025a10ae5fe472bb81dc8659ce7) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a `<meter>` now carries its amount as a percentage in `aria-valuetext`, as Native already did. Without it, NVDA read `<Meter value={0.6}>` as "progress bar, 0.6" and VoiceOver as "0.6". An author's own `aria-valuetext` still wins.
  
  A `Stepper` step's description is now separated from its status by a space a reader keeps. Before, VoiceOver read "completedEmail and password".

- [#804](https://github.com/iray-tno/hozo/pull/804) [`714cb5a`](https://github.com/iray-tno/hozo/commit/714cb5a934d99b93ef9221545eff0dc0db11bf65) Thanks [@iray-tno](https://github.com/iray-tno)! - A `TableCell` (and `TableHead`) takes a `ref` to its cell element on both platforms, for focusing it or measuring where it landed.
  
  On Native, a table's header cells no longer carry `accessibilityRole="header"`, which made TalkBack read row headers as headings too. A column header is still read as a heading ("Price, Heading"), through its collection item.
- Updated dependencies [[`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0), [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b), [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a), [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f), [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92)]:
  - @hozo/behaviors@0.3.0
  - @hozo/engine@0.3.0

## 0.2.0

- No package-specific public API change. Release in lockstep with the compiler, engine and component owners at 0.2.0.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/engine@0.2.0
  - @hozo/behaviors@0.2.0
