# @hozo/form

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.14.0
  - @hozo/engine@0.14.0

## 0.13.0

### Patch Changes

- [#3320](https://github.com/iray-tno/hozo/pull/3320) [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d) Thanks [@iray-tno](https://github.com/iray-tno)! - Android: TalkBack says the new time as soon as a step button of a `TimePicker` changes it. It said nothing until the focus moved.

- [#3275](https://github.com/iray-tno/hozo/pull/3275) [`f632731`](https://github.com/iray-tno/hozo/commit/f632731229af021ecea45e7eb36939c1bcbf4e1e) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: text in a fragment, such as `<>Day {n}</>`, shows when it is a `Pagination` icon, what a `Calendar`'s `renderDay` returns, or a `FileDropzone`'s children. It was not drawn.

- [#3300](https://github.com/iray-tno/hozo/pull/3300) [`7ec57e2`](https://github.com/iray-tno/hozo/commit/7ec57e22442d50826250ba39cf6c2e4e00dcd551) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android, opening a `NativeSelect` no longer moves its scrim up from the bottom of the screen together with the list. The two now fade in, as the date pickers do.

- [#3316](https://github.com/iray-tno/hozo/pull/3316) [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c) Thanks [@iray-tno](https://github.com/iray-tno)! - Fixes on React Native, found by using the components on a phone:
  
  - `NativeSelect` shows its choices on Android in a sheet at the bottom of the screen. They were unstyled rows with no background at the top of it, the first under the status bar.
  - `Toaster` puts toasts at the bottom of the screen, clear of the home indicator. They were drawn where the `Toaster` was written. Put `PortalProvider` from `@hozo/behaviors` around the app: without one, they are at the bottom of the view the `Toaster` is in.
  - A text field keeps its padding when it is focused on Android. The focus ring moved its text and caret to the left.
  - `Carousel` keeps its dots under the slides in a column with room to spare. The slides took all the height.
  - `Drawer` has no border, and no line of the page shows along the edge it stands on.

- [#3227](https://github.com/iray-tno/hozo/pull/3227) [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573) Thanks [@iray-tno](https://github.com/iray-tno)! - The text of an empty `DatePicker`, `DateRangePicker` and `DateTimePicker`, and on React Native the action `ContextMenu` offers a screen reader and the hint of a `Listbox` that takes several, come from `HozoI18nProvider`. They were English whatever the language.
- Updated dependencies [[`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/behaviors@0.13.0
  - @hozo/engine@0.13.0

## 0.12.0

### Minor Changes

- [#3113](https://github.com/iray-tno/hozo/pull/3113) [`1babcdf`](https://github.com/iray-tno/hozo/commit/1babcdfb2bfc52876c8f7e729d1b71b9927d4474) Thanks [@iray-tno](https://github.com/iray-tno)! - A class you pass to `InputGroup`, `PasswordInput` or `SearchInput` beats the group's own look, whatever the class is called, on the Web and on React Native. So does a border or outline colour in `thumbClassName` of `ColorPicker` on the Web. The looks for an error, for focus and for a disabled field still win over it.
  
  `InputGroup` of `@hozo/form` takes a class string besides a function of its state. The states are `disabled:`, `data-[hozo-invalid]:` and `data-[hozo-focused]:` in it, on both platforms:
  
  ```tsx
  <InputGroup className="border border-gray-400 data-[hozo-invalid]:border-red-600 data-[hozo-focused]:outline-2">
  ```
  
  **Breaking:** a `@hozo/compiler` older than this release rejects the new `@hozo/form` manifest as invalid. Upgrade `@hozo/*` together.

### Patch Changes

- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0
  - @hozo/behaviors@0.12.0

## 0.11.0

### Minor Changes

- [#2859](https://github.com/iray-tno/hozo/pull/2859) [`482d6fd`](https://github.com/iray-tno/hozo/commit/482d6fd158f8e3a59a107397fdc1ad831748c623) Thanks [@iray-tno](https://github.com/iray-tno)! - Package manifests gain a `controlNames` channel, which records the props of a render prop's argument that name the control it draws, per platform. `@hozo/form`'s `Field` and `@hozo/ui`'s `Field` publish `{ web: ['id'], native: ['accessibilityLabel', 'accessibilityLabelledBy'] }`. The compiler derives it from source: either a `<label htmlFor>` or a `nativeID`-labelled `Text` wired to the `children(...)` argument, or the children handed on to a component that has one.
  
  Breaking: a `@hozo/compiler` older than this release rejects the new `@hozo/form` and `@hozo/ui` manifests as invalid. Upgrade `@hozo/*` together.

### Patch Changes

- [#2963](https://github.com/iray-tno/hozo/pull/2963) [`647e543`](https://github.com/iray-tno/hozo/commit/647e543652fe5ed5179dc95b91eac48604a65bd6) Thanks [@iray-tno](https://github.com/iray-tno)! - `Form` moves focus to the first error on the submission that reveals it. Most forms show no error until the first press, and that press called `onSubmit`, showed the errors and left focus on the button; only the second one moved it. If `onSubmit` moves focus itself, that is kept, and an error that arrives later, from a server, moves nothing. On the Web only: React Native has no way to move a screen reader to a field.

- [#2936](https://github.com/iray-tno/hozo/pull/2936) [`e466599`](https://github.com/iray-tno/hozo/commit/e46659991e1c3afb4738e03af704e6824467d3be) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `InputGroup`, `InputGroupStart` and `InputGroupEnd`: a field with a unit, an icon or a button inside its border. The group draws the border, focus ring, error and disabled looks from the state of the `Input` in it, and pressing its text focuses the field.

- [#2940](https://github.com/iray-tno/hozo/pull/2940) [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add opt-in `HozoNativeControlsProvider` and `useHozoNativeControls` seam in `@hozo/behaviors` and wire it into the React Native halves of `Switch`, `Slider`, `BottomSheet`, `Menu`, `DatePicker`, and `NativeSelect` so applications can plug in platform-native controls (such as `@expo/ui` SwiftUI / Jetpack Compose adapters) with automatic fallback to Hozo's built-in accessible controls and zero changes to Web or default Native output.

- [#2981](https://github.com/iray-tno/hozo/pull/2981) [`e09a15b`](https://github.com/iray-tno/hozo/commit/e09a15b5ca00523db0142ead234349f33c23b3d7) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a control in a `Field` with an `error` now gets its error look, such as the red border of `Input`. `Field` handed over the error's text and never said the control was invalid, so only the Web drew it.

- [#2945](https://github.com/iray-tno/hozo/pull/2945) [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `PasswordInput`, a password field with a button that shows what was typed, and `SearchInput`, a search field with a clear button. The password is hidden again when its form is submitted. Escape clears a search, and Enter calls `onSearch`, but not the Enter an IME takes. The built-in words are in `hozoMessages`. `Button` now keeps `onMouseDown` on the Web.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b), [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b)]:
  - @hozo/behaviors@0.11.0
  - @hozo/engine@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.10.1
  - @hozo/engine@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0
  - @hozo/behaviors@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [[`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/engine@0.9.0
  - @hozo/behaviors@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [[`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc), [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba), [`7ec236a`](https://github.com/iray-tno/hozo/commit/7ec236a71f8e6255287ada27b656c3bc5690b42b), [`cd260f5`](https://github.com/iray-tno/hozo/commit/cd260f53623d6f05c6ba4cf719fc6726e38d7dd9), [`4e36be3`](https://github.com/iray-tno/hozo/commit/4e36be3602f7143a5912f5a5f060f1159deb09c7), [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c), [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2), [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f)]:
  - @hozo/behaviors@0.8.0
  - @hozo/engine@0.8.0

## 0.7.0

### Minor Changes

- [#2522](https://github.com/iray-tno/hozo/pull/2522) [`ff9905e`](https://github.com/iray-tno/hozo/commit/ff9905e94397196d1027d00d0bcd53a0230d6414) Thanks [@iray-tno](https://github.com/iray-tno)! - `Field` takes `controlId`: an id the caller already has for the control. On the Web it is the `id` handed to the control and the label's `for`, so a wrapper that takes an `id` from its own caller keeps the label association; on React Native it is handed to the control as `nativeID`. Left out, the id is generated as before, and the error's and description's ids are generated either way.

### Patch Changes

- Updated dependencies [[`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f)]:
  - @hozo/engine@0.7.0
  - @hozo/behaviors@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [[`44a8f8c`](https://github.com/iray-tno/hozo/commit/44a8f8c100cf5bcc5eb2ebd46573891eca4264e9)]:
  - @hozo/engine@0.6.0
  - @hozo/behaviors@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`cf3f4f0`](https://github.com/iray-tno/hozo/commit/cf3f4f0ab1dea633d5709a4a8efd2361de69c7d3), [`e908356`](https://github.com/iray-tno/hozo/commit/e908356bcdacc1810533237abaf9bf061bd1223d)]:
  - @hozo/behaviors@0.5.1
  - @hozo/engine@0.5.1

## 0.5.0

### Minor Changes

- [#2088](https://github.com/iray-tno/hozo/pull/2088) [`e405d06`](https://github.com/iray-tno/hozo/commit/e405d0670a81f1e62cba4d359891ee04d780ef94) Thanks [@iray-tno](https://github.com/iray-tno)! - Migrate `@hozo/form`'s `Field` (all 5 slots) and `TextArea` (all 3 slots) to audited owner contracts and route their literal class props through the prepared Web/Native path by default (supporting `Text` and `TextInput` leaf hosts, empty `authoredStyles`, and `readOnly`/`aria-invalid`/`aria-required` owner facts).

- [#2088](https://github.com/iray-tno/hozo/pull/2088) [`ce37d65`](https://github.com/iray-tno/hozo/commit/ce37d65abf5c33baf3ac03f0e14e0383325d264f) Thanks [@iray-tno](https://github.com/iray-tno)! - Migrate `@hozo/form`'s `NativeSelect` root control (`className`) to an audited owner contract (`hozoSelectStyle`) and route its literal class props through the prepared Web/Native path by default.

- [#2088](https://github.com/iray-tno/hozo/pull/2088) [`6202509`](https://github.com/iray-tno/hozo/commit/6202509a9dcbc5f70a789f71181ad60cdf0d37c3) Thanks [@iray-tno](https://github.com/iray-tno)! - Migrate `@hozo/form`'s `Calendar` (all 5 slots: `className`, `headerClassName`, `gridClassName`, `monthButtonClassName`, `dayClassName`) to audited owner contracts and route their literal class props through the prepared Web/Native path by default (supporting stateless split-text `View` hosts, `table`/`td` web hosts, and `data-hozo-*` calendar cell owner facts; also adding missing `data-hozo-disabled` on Web `Calendar` month buttons).

- [#2088](https://github.com/iray-tno/hozo/pull/2088) [`70d5d22`](https://github.com/iray-tno/hozo/commit/70d5d228ee2a47aa343290d1bdeca9438ea86e15) Thanks [@iray-tno](https://github.com/iray-tno)! - Migrate `@hozo/form`'s `DatePicker` (8 slots), `DateRangePicker` (8 slots), and `DateTimePicker` (9 slots) to audited owner contracts and route their literal class props through the prepared Web/Native path by default (supporting `aria-expanded` owner facts, forwarding prepared `Calendar` carriers, and adding missing `data-hozo-disabled` on Web picker triggers).

- [#2080](https://github.com/iray-tno/hozo/pull/2080) [`8e7ebb0`](https://github.com/iray-tno/hozo/commit/8e7ebb0db6f0712b255717e8041a692a719dde23) Thanks [@iray-tno](https://github.com/iray-tno)! - `@hozo/patterns`, `@hozo/form` and `@hozo/ui` now ship version 2 of `hozo.manifest.json`. It carries the package's exports, with the compiler primitive each one is where it is one, the owner contracts per class prop, `textPublish` (the pattern components that render a string child inside a `View`), the classes the package's own code requests, its class joiners, and whether its sources are compiled by the consumer. `@hozo/form` ships a manifest for the first time.
  
  The compiler reads `textForwarding` from version 1 and version 2 alike, and still reads the version 1 files that `hozo manifest` writes. A compiler from before this release reads nothing from a version 2 manifest, so upgrade `@hozo/compiler` together with these packages, or text styles handed to a nested Text from `@hozo/ui`'s components are lost on React Native.

### Patch Changes

- [#2085](https://github.com/iray-tno/hozo/pull/2085) [`25b982a`](https://github.com/iray-tno/hozo/commit/25b982a01af4aced3c574a12168bad7737aa51e8) Thanks [@iray-tno](https://github.com/iray-tno)! - Migrate `@hozo/form`'s `Form`, `SubmitButton`, and `FileDropzone` (`className`) to audited owner contracts and route their literal class lists through the prepared path by default on Web and Native ([#2045](https://github.com/iray-tno/hozo/issues/2045)).

- [#2088](https://github.com/iray-tno/hozo/pull/2088) [`6bf74bf`](https://github.com/iray-tno/hozo/commit/6bf74bfe5d7a6ab5daec57684e7bf714664c6e2c) Thanks [@iray-tno](https://github.com/iray-tno)! - Route `TimePicker` across all five slots (`className`, `fieldClassName`, `valueClassName`, `periodClassName`, and `stepClassName`) through audited `@hozo/form` owner contracts and the Native prepared-style carrier path, adding interactive split-text `View` event support and `data-hozo-step` owner facts.

- [#1758](https://github.com/iray-tno/hozo/pull/1758) [`129cf57`](https://github.com/iray-tno/hozo/commit/129cf57606c40599c34352f85caab5a38ab33da0) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `SubmitButton`, the button that submits the enclosing `Form`. On Web it is a real `<button type="submit">`, so Enter in any single-line field submits a form with several fields. On React Native it calls `useFormSubmit()`.

- [#2245](https://github.com/iray-tno/hozo/pull/2245) [`92dd0bf`](https://github.com/iray-tno/hozo/commit/92dd0bfd1da00d8d94ab6e62d6643c4b4a32b7e7) Thanks [@iray-tno](https://github.com/iray-tno)! - Declare Drawer, BottomSheet and NativeSelect's Native scrims as Pressable hosts in their styling contracts. Prepared resting styles and runtime interaction styles continue to use their existing paths.

- [#2097](https://github.com/iray-tno/hozo/pull/2097) [`1c38aa7`](https://github.com/iray-tno/hozo/commit/1c38aa77c632e059773c5dec024458899ea3f1e8) Thanks [@iray-tno](https://github.com/iray-tno)! - Support explicit single-platform owner contract shapes (`nativeHost: null` or `webHost: null`) and migrate the remaining five `@hozo/form` slots (`FileDropzone.activeClassName` on Web; `NativeSelect.{indicatorClassName,sheetClassName,scrimClassName,optionClassName}` on Native), bringing `formPendingOwners` to `0`.
- Updated dependencies [[`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e), [`ba5beaf`](https://github.com/iray-tno/hozo/commit/ba5beaf2fbaff50a5b6bb1595ee156cae9dd5a1c), [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d), [`0001fc4`](https://github.com/iray-tno/hozo/commit/0001fc442e38955770974fb5377002e4deb4b95f), [`ed04074`](https://github.com/iray-tno/hozo/commit/ed04074de82890b87590afb537a0bea99b2751a7), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`052b447`](https://github.com/iray-tno/hozo/commit/052b447351a669a12c5b8ced61bef5d07dc8a604), [`43680e3`](https://github.com/iray-tno/hozo/commit/43680e3643ba9f3f6e01f5c7aa885feb8e5c7b04), [`35cc5c3`](https://github.com/iray-tno/hozo/commit/35cc5c31ce90497de9a6f345e884af2d20a6bc60), [`5c823ee`](https://github.com/iray-tno/hozo/commit/5c823ee87f1996f7011290af68702ef7f19e5388), [`70643e9`](https://github.com/iray-tno/hozo/commit/70643e959d229a75fcdbd1316f9a972efb4a2622), [`3a3a8d5`](https://github.com/iray-tno/hozo/commit/3a3a8d52d64d0d580d9afaa298977c5c33f295f2), [`45eda5b`](https://github.com/iray-tno/hozo/commit/45eda5b451bdf1449c7c16172c03b2a9e743aaa6), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`4f62450`](https://github.com/iray-tno/hozo/commit/4f624503a4fb9f4af6f699f7d2deb55b69a72c36), [`ddd7c73`](https://github.com/iray-tno/hozo/commit/ddd7c73d09768ad8fbcf55c40859729b7271ea1a), [`2d28017`](https://github.com/iray-tno/hozo/commit/2d2801735d14c61193610e74bc6178f15b79d07e), [`cabc969`](https://github.com/iray-tno/hozo/commit/cabc9695ae805afa2c690aebcad5657f76f95eac), [`3f1754a`](https://github.com/iray-tno/hozo/commit/3f1754a523e62dc44ccc3da7294e9510e5203302), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/engine@0.5.0
  - @hozo/behaviors@0.5.0

## 0.4.0

### Minor Changes

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

### Patch Changes

- [#1144](https://github.com/iray-tno/hozo/pull/1144) [`54aa3b3`](https://github.com/iray-tno/hozo/commit/54aa3b34fe5628f0d90a6171ca51a6238a62a44e) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, `DatePicker`, `DateRangePicker` and `DateTimePicker` open their calendar in the top layer. The panel was fixed-positioned with no stacking of its own, so positioned content later in the page, such as a code block below the picker, painted over it.

- [#1303](https://github.com/iray-tno/hozo/pull/1303) [`79b0319`](https://github.com/iray-tno/hozo/commit/79b0319e7159d58d4cd15f997d6c1e88e16d6d4a) Thanks [@iray-tno](https://github.com/iray-tno)! - `Accordion` and `NativeSelect` show their chevrons on React Native. `@hozo/patterns`' `Accordion` takes an `indicator` callback, given each header's `expanded` and `disabled`, which draws a hidden node after the header, the same slot `Checkbox`, `Switch` and `RadioGroup` have. `@hozo/form`'s `NativeSelect` takes `indicatorClassName` for a hidden node after the value on React Native; the Web `<select>` draws its own. `@hozo/ui` uses both instead of an `::after` chevron, which React Native cannot draw.
- Updated dependencies [[`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6), [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35), [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1), [`fac2f53`](https://github.com/iray-tno/hozo/commit/fac2f53a7636c7373cf22c4d49fcf5a137bb08ec), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`e4734c8`](https://github.com/iray-tno/hozo/commit/e4734c832c6469edc4ba88a7e09209b2b2ccd29b), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`d5a1a1e`](https://github.com/iray-tno/hozo/commit/d5a1a1ee6a55dd50c6c2f91289a11a8665dd9d74), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950), [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb), [`c4696a4`](https://github.com/iray-tno/hozo/commit/c4696a4660ceb546fc9e29bc18d1fe73979681e5), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`c9a3b4d`](https://github.com/iray-tno/hozo/commit/c9a3b4d61541024c66165c91a4b7e2a75c9a203c), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b), [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134)]:
  - @hozo/behaviors@0.4.0
  - @hozo/engine@0.4.0

## 0.3.0

### Minor Changes

- [#821](https://github.com/iray-tno/hozo/pull/821) [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `FileDropzone`. It is a button that opens the file picker, with dropping files on it as a shortcut on the Web. Every pick is sorted by `accept`, the size limits and the count, and what was added and what was refused (with each reason) is announced in one sentence. On React Native it opens the application's `pickFiles`, or `expo-document-picker` when installed. With neither, it is disabled and says no picker is available.

### Patch Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Uncompiled View, Text and Image forward refs to their platform hosts. Container measurement preserves the host instead of replacing it, and Web View layout defaults agree between compiled output and fallback components.
  
  An uncompiled Svg now uses its accessibility label as its name, as the compiled path already did. Web controls, including generated Canvas controls and form/pattern actions, show the shared clickable cursor without giving disabled controls an active pointer.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HozoI18nProvider`, `hozoMessages`, locale/direction hooks and structural adapters for i18next and react-intl. Hozo's component labels, status descriptions and announcements can use the application's existing translation catalog, with English fallback messages. Hozo connects to an i18n library; it does not introduce a second translation engine or require one of these libraries as a dependency.
- Updated dependencies [[`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0), [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b), [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a), [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f), [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba), [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92)]:
  - @hozo/behaviors@0.3.0

## 0.2.0

- Introduce Calendar, DatePicker, DateRangePicker, TimePicker and DateTimePicker, including range selection, controlled month, locale-aware formatting and shared date/time arithmetic.
- Add Form submission/invalid-control coordination and TextArea sizing/count feedback.
- Add NativeSelect: browser select, iOS ActionSheet, modal-list fallback and an application-injected Native presenter.
- Include Web keyboard, virtual/real-reader and Native accessibility evidence. The unstyled controls still require application styling or the styled UI layer.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/behaviors@0.2.0
