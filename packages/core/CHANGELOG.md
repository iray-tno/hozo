# @hozo/core

## 0.14.0

### Patch Changes

- Updated dependencies [[`a36d2d0`](https://github.com/iray-tno/hozo/commit/a36d2d00189ca0f16eed165b93de977cdba32c87)]:
  - @hozo/patterns@0.14.0
  - @hozo/behaviors@0.14.0
  - @hozo/engine@0.14.0
  - @hozo/primitives@0.14.0
  - @hozo/semantics@0.14.0
  - @hozo/typography@0.14.0

## 0.13.0

### Minor Changes

- [#3204](https://github.com/iray-tno/hozo/pull/3204) [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb) Thanks [@iray-tno](https://github.com/iray-tno)! - `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler` and `TraceWaterfall` take their words from `HozoI18nProvider`, and `hozoMessages` has the keys. `@hozo/core` now exports `useHozoMessage`, which resolves one of Hozo's strings, and `englishHozoMessage`, its English for code outside React.

- [#3298](https://github.com/iray-tno/hozo/pull/3298) [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e) Thanks [@iray-tno](https://github.com/iray-tno)! - **Breaking:** `useHozoMessage()` and `englishHozoMessage` take the new type `HozoBaseMessageKey`. If your code keeps a key in a variable typed `HozoMessageKey` and passes it to either, type it `HozoBaseMessageKey`. Keys written in place, `hozoMessages` and the `translate` of a provider are as before.
  
  An app no longer loads the English of components it does not draw: `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler`, `TraceWaterfall` and `@hozo/a2ui` bring their own words. Metro also splits imports from `@hozo/behaviors/native`, which used to load every behaviour.

### Patch Changes

- [#3283](https://github.com/iray-tno/hozo/pull/3283) [`59248ee`](https://github.com/iray-tno/hozo/commit/59248ee3c8a932b4bf3ddfa50e2b80c756968e4c) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: an expression on its own, such as `<Button>{label}</Button>` or `<View>{count}</View>`, is drawn when it is text. So is text a component gets through a spread, `<Button {...props} />`. Only text written beside a string, `Tell {name}`, was. Compiled output calls `hozoLooseText` from `@hozo/core` for this, so update the two together.
  
  A caller's text classes also beat a component's own on text written straight in a `View`, as they already did on a `Text`: `<View className={cx('text-gray-900', className)}>Hi</View>`.

- [#3289](https://github.com/iray-tno/hozo/pull/3289) [`8e31400`](https://github.com/iray-tno/hozo/commit/8e31400e6032fe5edcf966524682b091c7438a4b) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: text is drawn in three more places it was lost: with several spreads on one element, `<View {...view} {...rest} />`; from a prop that is spread, `<View {...props.view} />`; and when a `Pressable`'s function child returns it, `<Pressable>{({ pressed }) => (pressed ? 'Down' : label)}</Pressable>`.

- [#3299](https://github.com/iray-tno/hozo/pull/3299) [`541db38`](https://github.com/iray-tno/hozo/commit/541db383b95b7f4bb38f40bfdf735843a38c3477) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: children that any spread brings are drawn, whatever the spread is: what a hook returns (`const view = useView()`, `<View {...view} />`) and what a call returns (`<View {...make()} />`), with a divider, a grid or a `before:` around them too.
- Updated dependencies [[`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e), [`c53ae47`](https://github.com/iray-tno/hozo/commit/c53ae47916de00cf9166fc8e460eda1e1137c555), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`6dfd189`](https://github.com/iray-tno/hozo/commit/6dfd18982d84e8dd27a231b87aff4e1661e5617e), [`b446790`](https://github.com/iray-tno/hozo/commit/b4467905f8fee4f3790dea737aa43e208a519bbb), [`f4cd399`](https://github.com/iray-tno/hozo/commit/f4cd399bc351d6ae052e469b0844dd3be65e86cc), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`f632731`](https://github.com/iray-tno/hozo/commit/f632731229af021ecea45e7eb36939c1bcbf4e1e), [`44ca636`](https://github.com/iray-tno/hozo/commit/44ca6362d2aba78c2c3415913af3d9fb413dc650), [`59248ee`](https://github.com/iray-tno/hozo/commit/59248ee3c8a932b4bf3ddfa50e2b80c756968e4c), [`d033429`](https://github.com/iray-tno/hozo/commit/d0334290bc0067d49210910825294d7cf3728e40), [`8ef2c16`](https://github.com/iray-tno/hozo/commit/8ef2c164e62d0497b2d437458b70644327400a0d), [`aa428f2`](https://github.com/iray-tno/hozo/commit/aa428f2dfef5357319a13239d03e7ac6080b6f90), [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c), [`8e31400`](https://github.com/iray-tno/hozo/commit/8e31400e6032fe5edcf966524682b091c7438a4b), [`541db38`](https://github.com/iray-tno/hozo/commit/541db383b95b7f4bb38f40bfdf735843a38c3477), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e), [`41056db`](https://github.com/iray-tno/hozo/commit/41056db50f3bf67482a1c863b3dc43168dc3f107), [`9c1b512`](https://github.com/iray-tno/hozo/commit/9c1b512a5b9c8d4bbd91dc3041056c35c2a8234f), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/behaviors@0.13.0
  - @hozo/patterns@0.13.0
  - @hozo/primitives@0.13.0
  - @hozo/engine@0.13.0
  - @hozo/semantics@0.13.0
  - @hozo/typography@0.13.0

## 0.12.0

### Minor Changes

- [#3109](https://github.com/iray-tno/hozo/pull/3109) [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5) Thanks [@iray-tno](https://github.com/iray-tno)! - Export `useReducedMotion()` publicly from `@hozo/behaviors` (`.` and `./native`) and `@hozo/core`, returning `true` during SSR and until the platform preference resolves on Web (`matchMedia`) and React Native (`AccessibilityInfo`). Migrate `@hozo/charts`, the landing 3D studies, and the Native showcase to share this hook.

### Patch Changes

- [#3157](https://github.com/iray-tno/hozo/pull/3157) [`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, `accessibilityLanguage` becomes the element's `lang`, so a screen reader can switch voice for it. It had no effect there before.

- [#3123](https://github.com/iray-tno/hozo/pull/3123) [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a class you pass to a component for a state wins over the component's own look for that state, as it does on the Web. `<Button className="disabled:bg-emerald-200" disabled>` is that green now. This goes for `Button`, `Chip`, `Input`, `Pagination`, and for your own components that put a `className` beside their classes with `cx`.
  
  A class with no state in it still loses to the component's look for a state, so a disabled button keeps looking disabled.
  
  The output of this `@hozo/compiler` needs this version of `@hozo/core` or later.

- [#3126](https://github.com/iray-tno/hozo/pull/3126) [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a text class you pass to a component built on a pressable reaches its label, as it does on the Web. `<Button className="bg-amber-300 text-black">Save</Button>` draws black words now, and `text-2xl` and `font-black` work the same way. This goes for `Button`, for links, and for your own components that put a `className` on a `Pressable`.
  
  The label takes it where the text is a direct child of the pressable. A `Text` inside a `View` inside the pressable keeps the pressable's own text classes, without the ones you pass.

- [#3127](https://github.com/iray-tno/hozo/pull/3127) [`737a0ea`](https://github.com/iray-tno/hozo/commit/737a0ea9bca94b8e0f1bbebda1e399608468f8db) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, buttons that cannot be pressed look it in two more components: the previous and next buttons of `Carousel` at either end, and both buttons of `AlertDialog` while it waits for `onConfirm`. Their `disabled:` classes were in the stylesheet and never applied. A `disabled:` class that you pass to one of these, or to the handle of `SortableList`, applies now as well.

- [#3141](https://github.com/iray-tno/hozo/pull/3141) [`9a00ae2`](https://github.com/iray-tno/hozo/commit/9a00ae2bc2732b10c61b6f40bf0cf2910363d125) Thanks [@iray-tno](https://github.com/iray-tno)! - Each package's README now says whether the package is stable, experimental or internal. The Packages page in the docs lists them all and explains what each level promises.
- Updated dependencies [[`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5), [`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`d791c49`](https://github.com/iray-tno/hozo/commit/d791c4934670f100d97118d7214584dd59a04b79), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af), [`737a0ea`](https://github.com/iray-tno/hozo/commit/737a0ea9bca94b8e0f1bbebda1e399608468f8db), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`a412020`](https://github.com/iray-tno/hozo/commit/a412020828fe5af797138d641162e012ad0870d5), [`ed0d66c`](https://github.com/iray-tno/hozo/commit/ed0d66cf13d74b914fb3d751ecf0d9ca4aaf3967), [`d69b0f8`](https://github.com/iray-tno/hozo/commit/d69b0f808b22e167c4b7bbd50e9005e602715d70), [`d9f6017`](https://github.com/iray-tno/hozo/commit/d9f6017e4fd78e25d372c49a66045a4d6d0797fc), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/primitives@0.12.0
  - @hozo/engine@0.12.0
  - @hozo/patterns@0.12.0
  - @hozo/behaviors@0.12.0
  - @hozo/semantics@0.12.0
  - @hozo/typography@0.12.0

## 0.11.0

### Minor Changes

- [#3033](https://github.com/iray-tno/hozo/pull/3033) [`6df9e89`](https://github.com/iray-tno/hozo/commit/6df9e8964ef019830ae9e1a2a68f0aac0e12250f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `WindowedTable` to `@hozo/ui`: `Table`'s look for hundreds of rows, with sorting and row selection. A column of `@hozo/patterns`' `WindowedTable` takes `headerClassName` and `cellClassName`.

- [#3030](https://github.com/iray-tno/hozo/pull/3030) [`3eedcc0`](https://github.com/iray-tno/hozo/commit/3eedcc048a7cf6a554042bec356b5f03e87460b9) Thanks [@iray-tno](https://github.com/iray-tno)! - A column of `WindowedTable` can hold a control in its header (`renderHeader`) and in each cell (`renderControl`), and can say how it is sorted (`sort`). On Android, Tab goes through the table row by row.

### Patch Changes

- [#2840](https://github.com/iray-tno/hozo/pull/2840) [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11) Thanks [@iray-tno](https://github.com/iray-tno)! - Escape ICU syntax characters (`'`, `{`, `}`, `#`) in pre-interpolated fallback strings passed to `fromReactIntl`, and export `toI18nextMessages()` so i18next projects can seed catalogues directly from `hozoMessages`.

- [#2965](https://github.com/iray-tno/hozo/pull/2965) [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4) Thanks [@iray-tno](https://github.com/iray-tno)! - `RefreshControl` can be imported from `@hozo/core`, as the documentation says. Only `HozoRefreshControl` was exported. A compiled app worked, because the compiler replaces the import, but TypeScript refused the name and code Hozo does not compile got `undefined`.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a), [`6ae026f`](https://github.com/iray-tno/hozo/commit/6ae026f746c85943de4c85f48c26981c06d004d2), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`9cc7d7a`](https://github.com/iray-tno/hozo/commit/9cc7d7a20d6070270cb0ec94001d18138fb2e39b), [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46), [`e6d8ab0`](https://github.com/iray-tno/hozo/commit/e6d8ab0ac4c9b766c671909f99dfdae024fef60c), [`51c0c2d`](https://github.com/iray-tno/hozo/commit/51c0c2d4ba686516caa9a1442246fef7d21c7d6b), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`d5b7cd5`](https://github.com/iray-tno/hozo/commit/d5b7cd5b11398f414c46824522280e32e86a4bec), [`2a1b7e4`](https://github.com/iray-tno/hozo/commit/2a1b7e4a0e8159aa42fabfcbb05a06465909d102), [`fef7d63`](https://github.com/iray-tno/hozo/commit/fef7d633dd796a7ae390a567246b3a4e3cd66469), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b), [`2ebaf4c`](https://github.com/iray-tno/hozo/commit/2ebaf4cfdf3d5814cea9a6d1edc044ed69cbf8b6), [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b), [`6201369`](https://github.com/iray-tno/hozo/commit/6201369aac17245979651aea27881ce51a373307), [`6df9e89`](https://github.com/iray-tno/hozo/commit/6df9e8964ef019830ae9e1a2a68f0aac0e12250f), [`3eedcc0`](https://github.com/iray-tno/hozo/commit/3eedcc048a7cf6a554042bec356b5f03e87460b9)]:
  - @hozo/behaviors@0.11.0
  - @hozo/patterns@0.11.0
  - @hozo/primitives@0.11.0
  - @hozo/semantics@0.11.0
  - @hozo/engine@0.11.0
  - @hozo/typography@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.10.1
  - @hozo/engine@0.10.1
  - @hozo/patterns@0.10.1
  - @hozo/primitives@0.10.1
  - @hozo/semantics@0.10.1
  - @hozo/typography@0.10.1

## 0.10.0

### Patch Changes

- [#2817](https://github.com/iray-tno/hozo/pull/2817) [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf) Thanks [@iray-tno](https://github.com/iray-tno)! - Make four React Native spellings work on the Web:
  
  - `<Pressable style={({ pressed }) => …}>` keeps its style, and a child written as `{({ pressed }) => …}` is drawn.
  - `<ScrollView contentContainerStyle>` styles the content, including `gap`, `alignItems` and `flexGrow`. It used to reach the page as an HTML attribute. `contentInset`, `bounces` and the platform scroller's other props no longer do either.
  - `{'\n'}` in a `Text`, `Paragraph` or `Heading` is a line break, and so is one in a string from your data. `whitespace-*` classes still decide.
  - A `ScrollView` given callbacks or a spread can be scrolled from the keyboard, as a plain one could.
- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`61abbfe`](https://github.com/iray-tno/hozo/commit/61abbfe509496dc2466ea6b26cac86c7da96ce1e), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0
  - @hozo/primitives@0.10.0
  - @hozo/typography@0.10.0
  - @hozo/patterns@0.10.0
  - @hozo/semantics@0.10.0
  - @hozo/behaviors@0.10.0

## 0.9.0

### Patch Changes

- [#2792](https://github.com/iray-tno/hozo/pull/2792) [`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack says how long a `FlatList` is and where each row sits: "In list Inbox, 60 items", then "41 of 60". With `numColumns` it says the length only. React Native 0.87 and 0.88 crash when a list says its length, so nothing changes there.

- [#2797](https://github.com/iray-tno/hozo/pull/2797) [`49d8611`](https://github.com/iray-tno/hozo/commit/49d8611af0b9feaea55e57e1fa69441a90c69789) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android, `[line-break:strict]` (or `loose`, `normal`) and `[word-break:auto-phrase]` on a `Text` now decide where Japanese lines break, with React Native 0.89 and Android 13 or later. They used to be ignored with a warning; the warning now says where they apply. iOS has no such control. A later `break-normal` or `text-wrap` also undoes an earlier `break-keep` or `text-balance`, as on the Web.

- [#2785](https://github.com/iray-tno/hozo/pull/2785) [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a class resolved at run time follows dark mode when it names a theme token with a `--dark` value. `<Text className={className}>` with `text-hozo-text-body` kept its light colour, which left A2UI's text close to unreadable on a dark card.

- [#2784](https://github.com/iray-tno/hozo/pull/2784) [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a value written between strings is drawn again. `<Pressable>Pressed {count} times</Pressable>` showed "Pressed" and "times" on two lines and lost the number; it is now one line of text with the spaces you wrote. The same holds in a `View`, and an element in that place, as in `Save {icon}`, still renders as itself.

- [#2801](https://github.com/iray-tno/hozo/pull/2801) [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack no longer counts the rows of a `Table` or `WindowedTable` inside a `FlatList` as items of that list. A cell was read as "Coffee, 1 of 60".

- [#2801](https://github.com/iray-tno/hozo/pull/2801) [`d4e13c8`](https://github.com/iray-tno/hozo/commit/d4e13c8691a08555e28e0fcd3949c64e453f85fd) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack says the shape of a `scrollable` `Table`, "In grid Orders, 3 rows, 2 columns", and then the row and the column as either changes. The column's name is no longer part of a cell's own name there, because TalkBack already says it.

- [#2804](https://github.com/iray-tno/hozo/pull/2804) [`784eed3`](https://github.com/iray-tno/hozo/commit/784eed3d11654c697fd37245ea46c1cc24b2dc93) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack says the shape of a `WindowedTable`, "In grid Orders, over a hundred rows, 3 columns", and then the row and the column as either changes, also on a row far past the mounted window. The column's name is no longer part of a cell's own name there, because TalkBack already says it.
- Updated dependencies [[`812a88e`](https://github.com/iray-tno/hozo/commit/812a88eaae4db79f8a0e1356eb765593f14847be), [`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef), [`09cf1d5`](https://github.com/iray-tno/hozo/commit/09cf1d5b618b57b636ab308ea292c6981d3e797a), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`d4e13c8`](https://github.com/iray-tno/hozo/commit/d4e13c8691a08555e28e0fcd3949c64e453f85fd), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533), [`784eed3`](https://github.com/iray-tno/hozo/commit/784eed3d11654c697fd37245ea46c1cc24b2dc93)]:
  - @hozo/patterns@0.9.0
  - @hozo/primitives@0.9.0
  - @hozo/engine@0.9.0
  - @hozo/semantics@0.9.0
  - @hozo/typography@0.9.0
  - @hozo/behaviors@0.9.0

## 0.8.0

### Patch Changes

- [#2650](https://github.com/iray-tno/hozo/pull/2650) [`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81) Thanks [@iray-tno](https://github.com/iray-tno)! - `Breadcrumb` takes `linkClassName` and `linkStyle` for its parent links, which it draws itself, so a class such as a focus ring can reach them. The compiler now lowers `Breadcrumb` as a primitive, as it does `Pagination`. On React Native, `linkClassName`'s `hover:`, `active:` and `focus-visible:` follow each link's own state.

- [#2622](https://github.com/iray-tno/hozo/pull/2622) [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06) Thanks [@iray-tno](https://github.com/iray-tno)! - `CodeBlock` takes a `ref` to a new `CodeBlockHandle`. Its `scrollToLine(line)` scrolls the block until that line is in the middle, on the Web and on React Native, whether or not the block is windowed. `line` is the number the gutter shows; a number past either end goes to that end. On React Native it also moves screen-reader focus to the line, so TalkBack or VoiceOver reads it and goes on from there.

- [#2595](https://github.com/iray-tno/hozo/pull/2595) [`4d391e8`](https://github.com/iray-tno/hozo/commit/4d391e8a7b97a4af52009fa92badad13cdbc00b5) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `LineBreak`: a line break inside text, which is `<br>` on the Web and a newline on React Native. It is a component, so it also works in inline children built at run time (decision 016).

- [#2701](https://github.com/iray-tno/hozo/pull/2701) [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ErrorBoundary` and `ErrorFallback` to `@hozo/ui`. A boundary given no `fallback` now shows a fallback drawn with your theme, with "Try again", announced to screen readers; `ErrorFallback` takes another `title`, `message`, `retryLabel` or extra `actions`, and its strings translate as `hozo.errorBoundary.*`. In every package, `onError` is now also called for errors caught by boundaries inside it, so one reporter at the root sees them all, and a reporter that throws no longer breaks the fallback. The bare fallback fits the space of what it replaces instead of centring itself, uses an `<h2>`, and takes focus only when focus was lost with the content. `describeError` is exported.

- [#2699](https://github.com/iray-tno/hozo/pull/2699) [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ErrorBoundary`, exported from `@hozo/core` and from the leaf `@hozo/core/error-boundary`. It catches a render error below it and shows your `fallback`; if that throws too, or if you pass none, it shows a bare fallback built from the host alone (DOM on Web, React Native's own components on Native). That fallback survives a failure in Hozo itself. `resetKeys`, `onReset`, `onError`, `labels` and `details` are supported (decision 017).
- Updated dependencies [[`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81), [`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`5c5e030`](https://github.com/iray-tno/hozo/commit/5c5e030fda14c77ccccba767fd76cf3e8422f433), [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06), [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020), [`eacd641`](https://github.com/iray-tno/hozo/commit/eacd641e0aaf9d496ab306bbc50db028a5a3559a), [`4d391e8`](https://github.com/iray-tno/hozo/commit/4d391e8a7b97a4af52009fa92badad13cdbc00b5), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`90e359d`](https://github.com/iray-tno/hozo/commit/90e359d0d4b7f0004fef0bf23cf4cd62bdcd47df), [`7e1d91f`](https://github.com/iray-tno/hozo/commit/7e1d91fc3acb60237c0306b1bc1c10da4921990d), [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4), [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc), [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed), [`d61b4c5`](https://github.com/iray-tno/hozo/commit/d61b4c59c22f48f71fdc04e2a63102162d7bd155), [`5c9c6cb`](https://github.com/iray-tno/hozo/commit/5c9c6cb41a7c726a4cd1a672ee709f5754a679ff), [`c6e5579`](https://github.com/iray-tno/hozo/commit/c6e5579469e3ced8fc1481424166000bfe4c830a), [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba), [`f4e5dc8`](https://github.com/iray-tno/hozo/commit/f4e5dc8d7036dc1c3eefa7e54d3640755df654ef), [`7ec236a`](https://github.com/iray-tno/hozo/commit/7ec236a71f8e6255287ada27b656c3bc5690b42b), [`116f12c`](https://github.com/iray-tno/hozo/commit/116f12cfc382b33525b9ad359ac44a983f16535e), [`02e09e6`](https://github.com/iray-tno/hozo/commit/02e09e6bca6b96e21b07116259a9edc01dbd1385), [`4ac2645`](https://github.com/iray-tno/hozo/commit/4ac264586218c0d923c5c346dbd5678e0f641b03), [`cd260f5`](https://github.com/iray-tno/hozo/commit/cd260f53623d6f05c6ba4cf719fc6726e38d7dd9), [`4e36be3`](https://github.com/iray-tno/hozo/commit/4e36be3602f7143a5912f5a5f060f1159deb09c7), [`53a39b0`](https://github.com/iray-tno/hozo/commit/53a39b04ddac82d93d01ccc2b4f2e6c1b7c06aea), [`14d55df`](https://github.com/iray-tno/hozo/commit/14d55dfc0e5c1cc33658dc1790d065af1e4bbd01), [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c), [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a), [`a8cb00a`](https://github.com/iray-tno/hozo/commit/a8cb00a84315613a541f826b18762e6ae3b94907), [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2), [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f), [`78171d1`](https://github.com/iray-tno/hozo/commit/78171d1ec6b07915a0332588a28cd26bfd4e070d), [`30f1b48`](https://github.com/iray-tno/hozo/commit/30f1b4815a86fd4c56782b3e9fa3f0caa30fb249), [`3c73f23`](https://github.com/iray-tno/hozo/commit/3c73f23ed9911530d4b405f9e05579588212d897)]:
  - @hozo/semantics@0.8.0
  - @hozo/behaviors@0.8.0
  - @hozo/patterns@0.8.0
  - @hozo/typography@0.8.0
  - @hozo/primitives@0.8.0
  - @hozo/engine@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [[`10429e5`](https://github.com/iray-tno/hozo/commit/10429e5d7a77a20871d44ac083b0b4d7edcd2606), [`6759f8f`](https://github.com/iray-tno/hozo/commit/6759f8f1affb9cb6f99c7843572f8233882ca6f9), [`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f), [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2), [`2d3ef81`](https://github.com/iray-tno/hozo/commit/2d3ef818a589c83dfa74bd58ba09c801d315ebff), [`b34b360`](https://github.com/iray-tno/hozo/commit/b34b36051404c6283aa0dd61fbfff23b3931c725), [`9537e9f`](https://github.com/iray-tno/hozo/commit/9537e9fc50b274fdea963cf77156a81e69c13eb9), [`fdbc72e`](https://github.com/iray-tno/hozo/commit/fdbc72ee173d418bcff8612fc776d13edfcc4c63), [`2b1adb0`](https://github.com/iray-tno/hozo/commit/2b1adb03f20481df688f537f3812c05f47d5c4f2)]:
  - @hozo/primitives@0.7.0
  - @hozo/semantics@0.7.0
  - @hozo/engine@0.7.0
  - @hozo/typography@0.7.0
  - @hozo/patterns@0.7.0
  - @hozo/behaviors@0.7.0

## 0.6.0

### Minor Changes

- [#2312](https://github.com/iray-tno/hozo/pull/2312) [`ffba3d5`](https://github.com/iray-tno/hozo/commit/ffba3d5f258b839d78a704f53d608063f799d913) Thanks [@iray-tno](https://github.com/iray-tno)! - Evaluate parent-relative `%`-mixed `calc()`, `min()`, `max()`, and `clamp()` on React Native when the parent lives in the same component (`w`, `h`, `size`, `min/max-*`, `basis`, `m*`, `p*`, `top/right/bottom/left/inset*`, and `space-x`/`space-y`) via opt-in `HozoMeasuredParent` and `HozoParentSizeQuery`, subtracting resolved border and padding insets with zero wrapper Views and zero runtime cost when unused.

- [#2379](https://github.com/iray-tno/hozo/pull/2379) [`9fabdd4`](https://github.com/iray-tno/hozo/commit/9fabdd4c0c2b03e7612d26a5ea41890918dd4450) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HozoInteractionQuery` and lower `group-hover:`, `group-focus:`, `group-active:`, and `group-focus-visible:` (including stacked variants, `backdrop:`, `placeholder:`/`caret-*`, class slots, and `group-*:*:`) on any descendant inside an interactive `.group` ancestor on React Native (`Pressable`, `Button`, `Link`, `TextInput`, `Dialog`, `Image`, `ScrollView`, animated views, and pattern hosts).

### Patch Changes

- [#2312](https://github.com/iray-tno/hozo/pull/2312) [`bace67a`](https://github.com/iray-tno/hozo/commit/bace67ab73e78d35dce0bf2e0a856f79e807d620) Thanks [@iray-tno](https://github.com/iray-tno)! - Support CSS math expressions (`calc()`, `min()`, `max()`, `clamp()`) for viewport units (`vw`/`vh`/`vmin`/`vmax`), `@container` units (`cqw`/`cqh`/`cqi`/`cqb`/`cqmin`/`cqmax`), and self-measured React Native boxes (`translate*`, `rounded*`, `gap*`, and `HozoGrid` column tracks) via opt-in `onLayout` without wrapper Views.

- [#2391](https://github.com/iray-tno/hozo/pull/2391) [`c511943`](https://github.com/iray-tno/hozo/commit/c511943cdde0aff8deb44af394b79ea88d99710a) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower Tailwind `first-letter:` inline typography, colour, background, decoration, and opacity utilities on React Native text primitives by splitting literal text at compile time into a nested `<Text>` span (and using `HozoFirstLetter` for dynamic children), while continuing to refuse non-inline box/layout properties.

- [#2332](https://github.com/iray-tno/hozo/pull/2332) [`4d7cd69`](https://github.com/iray-tno/hozo/commit/4d7cd69db6a3cd7aca172c6abfb57aa5272298d9) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower `focus-within:`, `has-[:focus]:`, `has-[:focus-visible]:`, `has-[:hover]:`, `has-[:active]:`, `has-hover:`, `has-focus:`, `has-focus-visible:`, and `has-pressed:` (and their negations) on React Native via zero-host-View opt-in `HozoSubtreeScope` and `HozoSubtreeBoundary`.

- [#2332](https://github.com/iray-tno/hozo/pull/2332) [`09f13ad`](https://github.com/iray-tno/hozo/commit/09f13ad2eddfbd1d76a79533f67057df6cff5569) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower same-component `peer-*` sibling variants (`peer-aria-*`, `peer-disabled`/`peer-enabled`, `peer-data-*`, `peer-rtl`/`peer-ltr`, `peer-first`/`last`/`odd`/`even`/`only`/`nth-*`, `peer-read-only`/`peer-placeholder-shown`, interactive `peer-hover`/`peer-focus`/`peer-focus-visible`/`peer-pressed`, and negated `not-peer-*`/`peer-not-*`) on React Native via zero-host-View opt-in `HozoPeerScope` and `HozoPeerQuery`.
- Updated dependencies [[`44a8f8c`](https://github.com/iray-tno/hozo/commit/44a8f8c100cf5bcc5eb2ebd46573891eca4264e9), [`ffba3d5`](https://github.com/iray-tno/hozo/commit/ffba3d5f258b839d78a704f53d608063f799d913), [`bace67a`](https://github.com/iray-tno/hozo/commit/bace67ab73e78d35dce0bf2e0a856f79e807d620), [`dd5e2b0`](https://github.com/iray-tno/hozo/commit/dd5e2b07654c656ec278c16cf7290e65df06471e), [`c511943`](https://github.com/iray-tno/hozo/commit/c511943cdde0aff8deb44af394b79ea88d99710a), [`4d7cd69`](https://github.com/iray-tno/hozo/commit/4d7cd69db6a3cd7aca172c6abfb57aa5272298d9), [`4793350`](https://github.com/iray-tno/hozo/commit/479335089239cb0eb5f6a7814f490af06ca1bc2e), [`9aa5245`](https://github.com/iray-tno/hozo/commit/9aa52454f4332e93409bb6c4a9a7f658398cfad6), [`9fabdd4`](https://github.com/iray-tno/hozo/commit/9fabdd4c0c2b03e7612d26a5ea41890918dd4450), [`09f13ad`](https://github.com/iray-tno/hozo/commit/09f13ad2eddfbd1d76a79533f67057df6cff5569), [`ec0aa3f`](https://github.com/iray-tno/hozo/commit/ec0aa3f460ce508b34d8dfb5429ebe1b0a2c17de), [`514676d`](https://github.com/iray-tno/hozo/commit/514676d9447bf70a5089137bb7f80d9faac71598), [`f4a6286`](https://github.com/iray-tno/hozo/commit/f4a62860d7c36e781ec71d5fe6146c750f2acdef)]:
  - @hozo/engine@0.6.0
  - @hozo/primitives@0.6.0
  - @hozo/semantics@0.6.0
  - @hozo/patterns@0.6.0
  - @hozo/typography@0.6.0
  - @hozo/behaviors@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`cf3f4f0`](https://github.com/iray-tno/hozo/commit/cf3f4f0ab1dea633d5709a4a8efd2361de69c7d3), [`f5df34f`](https://github.com/iray-tno/hozo/commit/f5df34f217907007af93a1a3edb801a1009733e8), [`e908356`](https://github.com/iray-tno/hozo/commit/e908356bcdacc1810533237abaf9bf061bd1223d)]:
  - @hozo/behaviors@0.5.1
  - @hozo/patterns@0.5.1
  - @hozo/engine@0.5.1
  - @hozo/primitives@0.5.1
  - @hozo/semantics@0.5.1
  - @hozo/typography@0.5.1

## 0.5.0

### Minor Changes

- [#2134](https://github.com/iray-tno/hozo/pull/2134) [`b3cd864`](https://github.com/iray-tno/hozo/commit/b3cd864b49f275244b24f31227ec1f592b6f2e89) Thanks [@iray-tno](https://github.com/iray-tno)! - Add WindowedTable for data with declared column widths and a fixed row height.
  Native renders rows through HozoFlatList; Web keeps every row in a semantic table.

- [#2059](https://github.com/iray-tno/hozo/pull/2059) [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe) Thanks [@iray-tno](https://github.com/iray-tno)! - RFC 006's whole-component Native text inheritance route is removed, now that [decision 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md) is the default. The internal `textInheritance` and `textStatic` compile options are gone. So are the generated components that only that route emitted: `HozoInheritedText`, `HozoInheritedView`, `HozoInheritedRelativeText`, `HozoInheritedPressable` and `HozoInheritedLabel`, with their `@hozo/core/generated/*` and `@hozo/primitives/generated/*` entries. Compiled output never referred to them unless the internal option was set. Native Chip's internal `hozoInheritedLabel` and `hozoInheritedText` props are gone too, along with the colour-motion field of the inheritance protocol, which only RFC 006's pressable published.

### Patch Changes

- [#2120](https://github.com/iray-tno/hozo/pull/2120) [`55a4dff`](https://github.com/iray-tno/hozo/commit/55a4dff1b332a0a275c0c40d2b7516a90e9a720d) Thanks [@iray-tno](https://github.com/iray-tno)! - `@hozo/core` ships an empty Hozo manifest, so an app that installs only `@hozo/core` builds again. The bundler's startup capture follows only packages with a manifest, so it stopped at core, never captured `@hozo/patterns` behind it, and the load guard failed the build with "`@hozo/patterns` declares a Hozo manifest, but the candidates captured at startup do not include it".

- [#1760](https://github.com/iray-tno/hozo/pull/1760) [`b4cc4f6`](https://github.com/iray-tno/hozo/commit/b4cc4f6b4941ed6f9fb63ff1f942dad781b760e5) Thanks [@iray-tno](https://github.com/iray-tno)! - `Popover` is exported from `@hozo/core`, as `Dialog` and `Menu` are. Its trigger takes `triggerAccessibilityLabel`, `triggerAccessibilityHint` and `triggerTestID`, so an icon-only trigger has a name of its own and a test id, on the Web and on React Native.
- Updated dependencies [[`e5c848d`](https://github.com/iray-tno/hozo/commit/e5c848de8f4ff732fc7fc4a2d343e34938df1800), [`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e), [`ba5beaf`](https://github.com/iray-tno/hozo/commit/ba5beaf2fbaff50a5b6bb1595ee156cae9dd5a1c), [`1585408`](https://github.com/iray-tno/hozo/commit/1585408e2fa23581c6b4b9a51fc8fc978d7e035b), [`14a5d69`](https://github.com/iray-tno/hozo/commit/14a5d69df011aefe076fe95ce9f4e539e63dbcf6), [`fd2f761`](https://github.com/iray-tno/hozo/commit/fd2f7613690fd5d95a78abc9bbdfd5cf3e7ccec4), [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d), [`0001fc4`](https://github.com/iray-tno/hozo/commit/0001fc442e38955770974fb5377002e4deb4b95f), [`ed04074`](https://github.com/iray-tno/hozo/commit/ed04074de82890b87590afb537a0bea99b2751a7), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`052b447`](https://github.com/iray-tno/hozo/commit/052b447351a669a12c5b8ced61bef5d07dc8a604), [`8e7ebb0`](https://github.com/iray-tno/hozo/commit/8e7ebb0db6f0712b255717e8041a692a719dde23), [`43680e3`](https://github.com/iray-tno/hozo/commit/43680e3643ba9f3f6e01f5c7aa885feb8e5c7b04), [`35cc5c3`](https://github.com/iray-tno/hozo/commit/35cc5c31ce90497de9a6f345e884af2d20a6bc60), [`b4bc0e3`](https://github.com/iray-tno/hozo/commit/b4bc0e3bec63c02a0d97b55b256714985385372f), [`5c823ee`](https://github.com/iray-tno/hozo/commit/5c823ee87f1996f7011290af68702ef7f19e5388), [`92dd0bf`](https://github.com/iray-tno/hozo/commit/92dd0bfd1da00d8d94ab6e62d6643c4b4a32b7e7), [`70643e9`](https://github.com/iray-tno/hozo/commit/70643e959d229a75fcdbd1316f9a972efb4a2622), [`9a5c4ac`](https://github.com/iray-tno/hozo/commit/9a5c4ac57fdc996649a323c72b4be55aeb221cd7), [`3a3a8d5`](https://github.com/iray-tno/hozo/commit/3a3a8d52d64d0d580d9afaa298977c5c33f295f2), [`42d209a`](https://github.com/iray-tno/hozo/commit/42d209a28c68625bd53c9020a72d4aed4ca38008), [`5b34340`](https://github.com/iray-tno/hozo/commit/5b34340442f3b965a2ab2478a2126976cc2083c2), [`b506b18`](https://github.com/iray-tno/hozo/commit/b506b1878a8cbb9cd2bf51f53dab020270562553), [`81d27ab`](https://github.com/iray-tno/hozo/commit/81d27ab01c4b732472499d098c847210355bad53), [`f12c2ce`](https://github.com/iray-tno/hozo/commit/f12c2ce32150fc8a8fb8df93a8935fed65b46105), [`7a2afc1`](https://github.com/iray-tno/hozo/commit/7a2afc14f3e738bbe31afc3a65a4dba03c0e7783), [`27537d4`](https://github.com/iray-tno/hozo/commit/27537d4b7e3333b193d60304e749be53ed9de4ff), [`4d5c352`](https://github.com/iray-tno/hozo/commit/4d5c35264598f870cfb6b5687e237bd9af03cb41), [`08f95e3`](https://github.com/iray-tno/hozo/commit/08f95e344e8efe417430d9a676e96a8ac9f46b52), [`1621dc6`](https://github.com/iray-tno/hozo/commit/1621dc6ac4b182d3ee6ced3e8167ba9d922feb07), [`99f46c1`](https://github.com/iray-tno/hozo/commit/99f46c196afb2a77572c41db22b4169163cffb48), [`42e3b9e`](https://github.com/iray-tno/hozo/commit/42e3b9ef734f5304436a5ccbb1136d79b7d5c033), [`6e69d43`](https://github.com/iray-tno/hozo/commit/6e69d43e99239ccf5263d7690739621f2946c767), [`efcd384`](https://github.com/iray-tno/hozo/commit/efcd3845c0dc073439bc8458c734ac62fa98b215), [`78f638c`](https://github.com/iray-tno/hozo/commit/78f638ce8383370c956074530c05a9db04856d64), [`cd0e5fd`](https://github.com/iray-tno/hozo/commit/cd0e5fd3e6c151d55917cb6eba0f3b5dde96fb52), [`b4cc4f6`](https://github.com/iray-tno/hozo/commit/b4cc4f6b4941ed6f9fb63ff1f942dad781b760e5), [`d85fee1`](https://github.com/iray-tno/hozo/commit/d85fee1b6162dde219133022cc3833f74768164a), [`135e8f2`](https://github.com/iray-tno/hozo/commit/135e8f2d7746b69e9643ba3748002bf354559215), [`e75af0b`](https://github.com/iray-tno/hozo/commit/e75af0ba22c10d74b67026272c704bc0e9fba7ab), [`b3cd864`](https://github.com/iray-tno/hozo/commit/b3cd864b49f275244b24f31227ec1f592b6f2e89), [`45eda5b`](https://github.com/iray-tno/hozo/commit/45eda5b451bdf1449c7c16172c03b2a9e743aaa6), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`4f62450`](https://github.com/iray-tno/hozo/commit/4f624503a4fb9f4af6f699f7d2deb55b69a72c36), [`ddd7c73`](https://github.com/iray-tno/hozo/commit/ddd7c73d09768ad8fbcf55c40859729b7271ea1a), [`2d28017`](https://github.com/iray-tno/hozo/commit/2d2801735d14c61193610e74bc6178f15b79d07e), [`cabc969`](https://github.com/iray-tno/hozo/commit/cabc9695ae805afa2c690aebcad5657f76f95eac), [`3f1754a`](https://github.com/iray-tno/hozo/commit/3f1754a523e62dc44ccc3da7294e9510e5203302), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/primitives@0.5.0
  - @hozo/engine@0.5.0
  - @hozo/patterns@0.5.0
  - @hozo/behaviors@0.5.0
  - @hozo/typography@0.5.0
  - @hozo/semantics@0.5.0

## 0.4.0

### Minor Changes

- [#1243](https://github.com/iray-tno/hozo/pull/1243) [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a portable one-axis drag behavior, Splitter and ResizablePane. Panes resize with captured pointer drags, Web keyboard commands and Native accessibility actions, support logical sides and collapse/restore, and expose change/commit callbacks for application-owned persistence.

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

- [#1245](https://github.com/iray-tno/hozo/pull/1245) [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134) Thanks [@iray-tno](https://github.com/iray-tno)! - Add portable CodeLines and CodeBlock with application-supplied tokens, semantic line marks, hidden gutters, line numbers, wrapping, accessible scrolling and copy feedback. Supply Native clipboard access through CodeClipboardProvider. Pure model, Shiki connection and fence metadata helpers have independent subpaths; no highlighter or diff runtime is included.
  
  Del now renders a semantic `<del>` on Web instead of `<s>`. Strikethrough retains `<s>`; Ins adds `<ins>` with underline on Native.

### Patch Changes

- [#1099](https://github.com/iray-tno/hozo/pull/1099) [`d7dd5b9`](https://github.com/iray-tno/hozo/commit/d7dd5b9d91a77c6cf647ba2de6fb321f8e558613) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Button` whose props reach it through a rest spread (`function B({ href, ...rest }) { return <Button {...rest} /> }`) works again on the Web. Since the compiler started deciding such a Button's element at build time, the spread reached the `<button>` or `<a>` raw, so `onPress` never became `onClick` and clicking an `@hozo/ui` Button did nothing. The spread now goes through the same translation as the uncompiled `Button`: `onPress`, `accessibilityLabel`, `accessibilityHint`, `testID`, `nativeID`, `disabled` and `data-*`. On an anchor, a press is still suppressed while disabled.

- [#1056](https://github.com/iray-tno/hozo/pull/1056) [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, a `style` a caller passes through a component's `{...rest}` no longer replaces the styles compiled from its classes: the two compose, classes first and the caller's style after, as the owner itself composes them. Elements whose spreads cannot carry `style` compile as before.

- [#1119](https://github.com/iray-tno/hozo/pull/1119) [`242253d`](https://github.com/iray-tno/hozo/commit/242253da3910698e0838d74cbc9d51e1ca5995d6) Thanks [@iray-tno](https://github.com/iray-tno)! - A `TextInput` whose props reach it through a spread (`function F(props) { return <TextInput {...props} /> }`) works on the Web. The spread reached the `<input>` or `<textarea>` raw, so `onChangeText` was never called and a controlled `@hozo/ui` `Input` could not be typed into. The spread now goes through the same translation as the uncompiled `TextInput`: `onChangeText`, `onSubmitEditing`, `editable`, `keyboardType`, `secureTextEntry`, `returnKeyType`, `autoCorrect`, the `accessibility*` props, `testID` and `nativeID`. A named `onChangeText` that is `undefined` no longer throws when the field is typed into.

- [#1124](https://github.com/iray-tno/hozo/pull/1124) [`e7d97e9`](https://github.com/iray-tno/hozo/commit/e7d97e981615355534d0ea20c4a70410556cbda4) Thanks [@iray-tno](https://github.com/iray-tno)! - A `View`, `Text`, `Image` or document primitive whose props reach it through a spread (`function Box(props) { return <View {...props} /> }`) keeps them on the Web. The spread reached the element raw, so `accessibilityLabel`, `accessibilityHint`, `testID`, `nativeID`, `pointerEvents`, `accessibilityState`, `accessibilityValue` and `accessibilityLiveRegion` became unknown attributes, and the element lost its accessible name. The spread now goes through the same translation as the uncompiled primitive. On an `Image` it also resolves an object or list `src` and uses the accessibility label as `alt`.
- Updated dependencies [[`3ad9a9d`](https://github.com/iray-tno/hozo/commit/3ad9a9d10138f5aafa64d80971e628ab4434aa03), [`e90b243`](https://github.com/iray-tno/hozo/commit/e90b2430e542706bff0c8c5001d94d1180b7d8a2), [`d7dd5b9`](https://github.com/iray-tno/hozo/commit/d7dd5b9d91a77c6cf647ba2de6fb321f8e558613), [`27536fc`](https://github.com/iray-tno/hozo/commit/27536fc602947b8928df7fa4d8940363fc0e3a67), [`99892e2`](https://github.com/iray-tno/hozo/commit/99892e25f536991e2966aa60769bd7155d5d8336), [`6dd5256`](https://github.com/iray-tno/hozo/commit/6dd525626b8535772381dfb7c28dac665a063a16), [`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6), [`d674538`](https://github.com/iray-tno/hozo/commit/d674538468608c9aa128494f983bf022722c4337), [`38ac1a9`](https://github.com/iray-tno/hozo/commit/38ac1a9521cb83e714471d76885925aa9bd6ade8), [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35), [`7ad0aaa`](https://github.com/iray-tno/hozo/commit/7ad0aaa1ea5db43cb04d4cb4f471e738265f4f1e), [`1b54676`](https://github.com/iray-tno/hozo/commit/1b54676fbc476f848d2e834a9443fde0bf888ce9), [`301e475`](https://github.com/iray-tno/hozo/commit/301e475d88e4628517a9b4fb2b2f0a245af62144), [`2c37b3c`](https://github.com/iray-tno/hozo/commit/2c37b3cccc43c7671c61c5f46b81e60fc5ba82a2), [`3fb505a`](https://github.com/iray-tno/hozo/commit/3fb505a3ce6a7793eef0037ec27d72edea0abf27), [`205b7a6`](https://github.com/iray-tno/hozo/commit/205b7a66a93fdfe3df702c4cd326abb3a4a0a9a4), [`82c2472`](https://github.com/iray-tno/hozo/commit/82c24723090e6f1b4c29f60017d8d1d10a639b62), [`0b1a810`](https://github.com/iray-tno/hozo/commit/0b1a810adccf701a2b1ec76b9cc61af484e7282d), [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1), [`fac2f53`](https://github.com/iray-tno/hozo/commit/fac2f53a7636c7373cf22c4d49fcf5a137bb08ec), [`b0c6f22`](https://github.com/iray-tno/hozo/commit/b0c6f220c74d8a5c5a0c13bcf5fc9f8b97a25419), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`ffd5b6b`](https://github.com/iray-tno/hozo/commit/ffd5b6bbb0021d512d416fc5d8ae7441cc18c463), [`97b956c`](https://github.com/iray-tno/hozo/commit/97b956c9ee6ef1bd0721bc09923c1bc9102b14f7), [`e3730c7`](https://github.com/iray-tno/hozo/commit/e3730c735239b78d713e275429a568f047653a49), [`c49b78b`](https://github.com/iray-tno/hozo/commit/c49b78b8daa63e0fdc2a44f6d83461960f71bf27), [`381b826`](https://github.com/iray-tno/hozo/commit/381b826b09abefbc36c17ceb812ad13d528d818b), [`4b50482`](https://github.com/iray-tno/hozo/commit/4b50482e7ce1085970cda578e17fe4deeffa7234), [`79b0319`](https://github.com/iray-tno/hozo/commit/79b0319e7159d58d4cd15f997d6c1e88e16d6d4a), [`262aca9`](https://github.com/iray-tno/hozo/commit/262aca978ebe1c79c61bac914b01f50e5768c0bc), [`d6beff8`](https://github.com/iray-tno/hozo/commit/d6beff866c9b57a9d7bcf12bf7ab16622dcde78c), [`e4734c8`](https://github.com/iray-tno/hozo/commit/e4734c832c6469edc4ba88a7e09209b2b2ccd29b), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`272063f`](https://github.com/iray-tno/hozo/commit/272063f6f13901c9b919e987b496f6cf7d7c1952), [`701eb1f`](https://github.com/iray-tno/hozo/commit/701eb1fdd1abce723bad1f8d8faad98b3fc6dcd5), [`d5a1a1e`](https://github.com/iray-tno/hozo/commit/d5a1a1ee6a55dd50c6c2f91289a11a8665dd9d74), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`eb31fc7`](https://github.com/iray-tno/hozo/commit/eb31fc745fb581ee06db50e10db3b0aa60518870), [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950), [`4b50034`](https://github.com/iray-tno/hozo/commit/4b500340d7b3ec96066a6a37c8c23d326a9f73ef), [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb), [`c4696a4`](https://github.com/iray-tno/hozo/commit/c4696a4660ceb546fc9e29bc18d1fe73979681e5), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`c9a3b4d`](https://github.com/iray-tno/hozo/commit/c9a3b4d61541024c66165c91a4b7e2a75c9a203c), [`9499425`](https://github.com/iray-tno/hozo/commit/94994254d4cc7efce6fa611ea22c1b03ada99118), [`95f90cd`](https://github.com/iray-tno/hozo/commit/95f90cd2b12e90929e0a1e58c0e3e0220557f9a0), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b), [`242253d`](https://github.com/iray-tno/hozo/commit/242253da3910698e0838d74cbc9d51e1ca5995d6), [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134), [`6901bd2`](https://github.com/iray-tno/hozo/commit/6901bd2ed536d9482b3cb273cae9059a803b14b4), [`98c1e65`](https://github.com/iray-tno/hozo/commit/98c1e65e578b885bd8184dd2eee1617b6d01cfbc), [`bc65476`](https://github.com/iray-tno/hozo/commit/bc654769284e1429e00028d8b6176cbdafab59c8), [`e7d97e9`](https://github.com/iray-tno/hozo/commit/e7d97e981615355534d0ea20c4a70410556cbda4)]:
  - @hozo/patterns@0.4.0
  - @hozo/primitives@0.4.0
  - @hozo/behaviors@0.4.0
  - @hozo/typography@0.4.0
  - @hozo/engine@0.4.0
  - @hozo/semantics@0.4.0

## 0.3.0

### Minor Changes

- [`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Avatar`: a person's picture, or their initials when it is absent or fails to load, read as one image named for the person, with an optional status read after the name ("Ada Lovelace, online"). The headless version lives in `@hozo/patterns`, and the look (three sizes and a status dot) in `@hozo/ui`. Its class lists compile on both platforms, as `Chip`'s do. `@hozo/core` now also exports `Chip`, which it previously reached only through compiled output.

- [#818](https://github.com/iray-tno/hozo/pull/818) [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ColorPicker`. It offers:
  - preset swatches as a radio group;
  - hue, saturation and lightness (and opacity, with `alpha`) as ordinary sliders rather than a two-dimensional square, which a keyboard and a screen reader can reach but not operate;
  - a hex field;
  - on the Web, an optional eyedropper where the browser has one.
  
  Every colour is read named and numbered, for example "dark blue, #1e3a8a", and the names go through the i18n connection. `Slider` on the Web now also takes a track `style`.

- [#817](https://github.com/iray-tno/hozo/pull/817) [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `CommandPalette` and `useCommandShortcut`.
  
  **`CommandPalette`** is a searchable list of commands in a modal.
  - On the Web it is a dialog holding a combobox and a grouped listbox. The arrow keys move through the matching commands while focus stays in the field (`aria-activedescendant`), Enter runs one, and Escape closes it and returns focus.
  - On React Native it is a full-screen modal with a button per command.
  - On both platforms, matches are ranked (starts with, then a word that starts with, then contains, then the letters in order), and the number of matches is announced as the query narrows them.
  - The headless version lives in `@hozo/patterns` and the look in `@hozo/ui`.
  
  **`useCommandShortcut`** (`@hozo/behaviors`) calls a function for ⌘K on a Mac and Ctrl+K elsewhere. It does nothing on React Native.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HozoI18nProvider`, `hozoMessages`, locale/direction hooks and structural adapters for i18next and react-intl. Hozo's component labels, status descriptions and announcements can use the application's existing translation catalog, with English fallback messages. Hozo connects to an i18n library; it does not introduce a second translation engine or require one of these libraries as a dependency.

- [#809](https://github.com/iray-tno/hozo/pull/809) [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `OtpInput`, for a one-time code or a PIN. It is one real input drawn as cells, so a screen reader finds one field ("Verification code, 6 characters"), and a pasted or autofilled code lands at once. It asks each platform for a one-time code: `autocomplete="one-time-code"` on the Web, `textContentType="oneTimeCode"` on iOS and `autoComplete="sms-otp"` on Android. `mask` turns it into a PIN. The active and filled cells are styled by class lists the pattern applies, so the look reaches React Native as well.

- [#797](https://github.com/iray-tno/hozo/pull/797) [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Pagination`: numbered pages with previous and next, inside a `<nav>` named "Pagination". The current page is marked with `aria-current="page"` (`selected` on Native), and the ends are disabled in place rather than removed. With `getPageHref` every page is a link, which on Native goes through the installed router. The current page and the disabled ends are styled by class lists the pattern applies (`currentItemClassName`, `disabledItemClassName`), so the same look reaches React Native, where there are no selectors.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Preformatted` for content whose whitespace is meaningful: a real `<pre>` on Web and monospace Text preserving line breaks on Native. Put `Code` inside it for a code sample; the block and the inline code keep their separate semantics.

- [#798](https://github.com/iray-tno/hozo/pull/798) [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Stepper`: where a person is in a process of several steps. Each step is read with its position and status in words ("Step 2 of 3: Profile, current"), so the status is never carried by colour alone. The current step is marked `aria-current="step"` on the Web and `selected` on Native. With `onStepPress` the steps are buttons. Each status has class lists for the step and its indicator, applied by the pattern, so the look reaches React Native as well.

- [#800](https://github.com/iray-tno/hozo/pull/800) [`18a0e93`](https://github.com/iray-tno/hozo/commit/18a0e93cac8a778ca919c23d0ccfe7a65c506ef6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Table`, `TableCaption`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead` and `TableCell`.
  
  - **Web:** they are the table elements themselves, and a header cell is `scope="col"` unless the author says otherwise.
  - **React Native,** which has no table:
    - Each column is as wide as its widest cell, the way the browser's automatic table layout does it. A table is shrink-to-fit by default, shares out the spare room in proportion with `w-full`, shrinks its columns to fit when too wide, or scrolls sideways with `scrollable`.
    - A data cell is read with its column's header ("Price, $12").
    - Each cell carries its row and column for TalkBack.

### Patch Changes

- [#795](https://github.com/iray-tno/hozo/pull/795) [`8e110be`](https://github.com/iray-tno/hozo/commit/8e110be92d0ea8d435ecd1f5e7dcfb236b00b368) Thanks [@iray-tno](https://github.com/iray-tno)! - `Chip`'s `className` and `removeClassName` now style it on React Native. Before, both were ignored there. The compiler lowers `Chip` from `@hozo/core` to `HozoChip` and hands its two class lists over as `style` and `removeStyle`. On the Web they are compiled to classes as before. The Native pattern moves text styles such as `text-white` onto its label, where a `Text` can draw them.

- [#794](https://github.com/iray-tno/hozo/pull/794) [`42d0e77`](https://github.com/iray-tno/hozo/commit/42d0e7772061d498b1bc2a1ae170cea93607ba10) Thanks [@iray-tno](https://github.com/iray-tno)! - `Meter` now draws its bar on React Native: a track, a fill as wide as the amount, and the fill coloured by `low`, `high` and `optimum` the way Chrome colours `<meter>`. Before, Native rendered an empty 80 x 16 box. The author's `className` styles the track. The compiled and uncompiled paths are now one component, `HozoMeter`.
- Updated dependencies [[`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0), [`8e110be`](https://github.com/iray-tno/hozo/commit/8e110be92d0ea8d435ecd1f5e7dcfb236b00b368), [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b), [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a), [`ace032d`](https://github.com/iray-tno/hozo/commit/ace032d26b7e9e50aecf058cd222f7b362a3f225), [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`42d0e77`](https://github.com/iray-tno/hozo/commit/42d0e7772061d498b1bc2a1ae170cea93607ba10), [`8a7c8c7`](https://github.com/iray-tno/hozo/commit/8a7c8c73dc20d025a10ae5fe472bb81dc8659ce7), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f), [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92), [`714cb5a`](https://github.com/iray-tno/hozo/commit/714cb5a934d99b93ef9221545eff0dc0db11bf65), [`18a0e93`](https://github.com/iray-tno/hozo/commit/18a0e93cac8a778ca919c23d0ccfe7a65c506ef6)]:
  - @hozo/patterns@0.3.0
  - @hozo/behaviors@0.3.0
  - @hozo/primitives@0.3.0
  - @hozo/engine@0.3.0
  - @hozo/semantics@0.3.0
  - @hozo/typography@0.3.0

## 0.2.0

- Keep the existing facade API and upgrade its primitive, pattern, typography, semantic and SVG owners together.
- Existing re-exported primitives benefit from React 19 ref-prop fixes and owner-package motion/accessibility repairs. Import newly added patterns and form/UI domains from their own packages; this release does not add every new widget to the facade.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/primitives@0.2.0
  - @hozo/patterns@0.2.0
  - @hozo/semantics@0.2.0
  - @hozo/typography@0.2.0
  - @hozo/engine@0.2.0
