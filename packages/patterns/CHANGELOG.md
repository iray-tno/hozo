# @hozo/patterns

## 0.14.0

### Patch Changes

- [#3330](https://github.com/iray-tno/hozo/pull/3330) [`a36d2d0`](https://github.com/iray-tno/hozo/commit/a36d2d00189ca0f16eed165b93de977cdba32c87) Thanks [@iray-tno](https://github.com/iray-tno)! - The remove button of a `Chip`, and of an option chosen in a multiple `Combobox`, sits in the centre of the pill's round end, where it was 8px too far in. Its cross is drawn now, so it is in the middle with every font, and the label has 4px more room at a round end. In a `Chip` that a column stretches, the button is at the end rather than beside the label. The `Combobox` of `@hozo/patterns` takes a `removeIcon`.
- Updated dependencies []:
  - @hozo/behaviors@0.14.0
  - @hozo/engine@0.14.0
  - @hozo/primitives@0.14.0
  - @hozo/typography@0.14.0

## 0.13.0

### Minor Changes

- [#3320](https://github.com/iray-tno/hozo/pull/3320) [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d) Thanks [@iray-tno](https://github.com/iray-tno)! - Android: with a hardware keyboard, Alt+Up and Alt+Down move the focused row of a vertical `SortableList`, and Up and Down change a focused `Slider`. React Native does not pass these keys to JavaScript, so this needs the optional `@hozo/native`: call `setFocusedArrowBinder(bindFocusedArrows)` before mounting the app.

- [#3170](https://github.com/iray-tno/hozo/pull/3170) [`6dfd189`](https://github.com/iray-tno/hozo/commit/6dfd18982d84e8dd27a231b87aff4e1661e5617e) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: classes passed to an `Alert`, or to a component of your own that is a `View` around `{children}`, now reach every `Text` inside it. Before, the component's own text classes won: with `const Box = ({ children, className }) => <View className={cx('text-white', className)}>{children}</View>` in another file, `<Box className="text-red-500"><Text>Late</Text></Box>` was white.
  
  A `Text`'s own classes still win. Package manifests gain an optional `publishesText`, which an older compiler rejects, so update every `@hozo/*` package together. A component library that writes its own manifest needs no change; writing it again gives its callers the same fix.

- [#3168](https://github.com/iray-tno/hozo/pull/3168) [`b446790`](https://github.com/iray-tno/hozo/commit/b4467905f8fee4f3790dea737aa43e208a519bbb) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: classes passed to a `Button`, a `Checkbox` or a `Switch` now reach every `Text` inside it, and so do the component's own disabled colours. Before, only bare words took them: `<Button className="text-red-500"><Text>Save</Text></Button>` kept the button's own colour, and a component of your own that draws the label got none of the button's text styles.
  
  A `Text`'s own classes still win. This also holds for a component you write on `Pressable`. The compiled output needs `@hozo/primitives` and `@hozo/patterns` of this version, so update every `@hozo/*` package together.

- [#3311](https://github.com/iray-tno/hozo/pull/3311) [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Combobox`'s list floats over the page instead of moving what follows it down, in an app wrapped in `PortalProvider`. It goes above the field when the keyboard leaves more room there, and follows the field as the page scrolls. Without a provider, and while a screen reader is on, it stays under the field as before. `Dialog`, `BottomSheet` and `Drawer` now hold a provider of their own; your own `Modal`, or a screen presented as a modal, needs one inside it. On the Web `PortalProvider`'s `container` is now optional, so one root can be written for both, and the Expo template has the provider in place.

- [#3309](https://github.com/iray-tno/hozo/pull/3309) [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` opens when its field is touched on React Native, with every option in the list. It opened only once something had been typed, because the other way to open it is an arrow key. When nothing matches, both platforms now say "No results" instead of drawing an empty box; `emptyMessage` still replaces it, and the pattern takes `emptyClassName`.

- [#3206](https://github.com/iray-tno/hozo/pull/3206) [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e) Thanks [@iray-tno](https://github.com/iray-tno)! - An uncompiled `Pressable` on the Web keeps the `tabIndex` it is given, as a compiled one does; it was always 0. `View` takes `onFocus`, `onBlur` and `onKeyDown`, and `Checkbox` takes `ref` and `tabIndex`.

### Patch Changes

- [#3260](https://github.com/iray-tno/hozo/pull/3260) [`c53ae47`](https://github.com/iray-tno/hozo/commit/c53ae47916de00cf9166fc8e460eda1e1137c555) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: an `Alert` whose message is several children, such as `<Alert>{error}{stale ? ' Showing previous results.' : ''}</Alert>`, shows its text. It drew an empty box, and iOS announced nothing. Text beside an element is drawn too.

- [#3265](https://github.com/iray-tno/hozo/pull/3265) [`f4cd399`](https://github.com/iray-tno/hozo/commit/f4cd399bc351d6ae052e469b0844dd3be65e86cc) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: an `AlertDialog` or a `ContextMenu` whose content is several children, such as `<AlertDialog …>{error}{hint}</AlertDialog>`, shows its text. Text there was not drawn unless it was the only child.

- [#3295](https://github.com/iray-tno/hozo/pull/3295) [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, an Accordion panel that animates its height no longer flickers open and shut when it is tapped, and no longer opens to an empty box afterwards. Its content was measured while the panel squeezed it, so closing a panel restarted its own animation and then remembered the text as having no height. A transition read from classes also no longer starts over each time its component renders.

- [#3275](https://github.com/iray-tno/hozo/pull/3275) [`f632731`](https://github.com/iray-tno/hozo/commit/f632731229af021ecea45e7eb36939c1bcbf4e1e) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: text in a fragment, such as `<>Day {n}</>`, shows when it is a `Pagination` icon, what a `Calendar`'s `renderDay` returns, or a `FileDropzone`'s children. It was not drawn.

- [#3272](https://github.com/iray-tno/hozo/pull/3272) [`44ca636`](https://github.com/iray-tno/hozo/commit/44ca6362d2aba78c2c3415913af3d9fb413dc650) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: text given to `RadioGroup`, `Menu`, `Popover`, `Listbox`, `Combobox`, `Accordion` and `Carousel` as a label, a trigger, a header, an icon or a slide shows when it is not one string: a number, or `<>Tell {name}</>`. It was not drawn. In `Alert`, `AlertDialog`, `ContextMenu`, `Checkbox`, `Switch` and `Chip`, such a fragment is now one line of text.

- [#3319](https://github.com/iray-tno/hozo/pull/3319) [`8ef2c16`](https://github.com/iray-tno/hozo/commit/8ef2c164e62d0497b2d437458b70644327400a0d) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, every item of a long `Menu` or `ContextMenu` can be reached: the sheet scrolls, where it used to run off the bottom of the screen. `CommandPalette` keeps its list above the keyboard, and stands near the top of the screen as it does on the Web.

- [#3297](https://github.com/iray-tno/hozo/pull/3297) [`aa428f2`](https://github.com/iray-tno/hozo/commit/aa428f2dfef5357319a13239d03e7ac6080b6f90) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a BottomSheet or Drawer slides in over a scrim that fades, where the scrim used to come in from the edge with it. Both leave the way they came. A BottomSheet with more than one stop follows its handle again: the drag never began, so touching the handle only jumped the sheet to its next stop, and that move is now a slide. A sheet or drawer dragged away goes back when its owner keeps it open.

- [#3316](https://github.com/iray-tno/hozo/pull/3316) [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c) Thanks [@iray-tno](https://github.com/iray-tno)! - Fixes on React Native, found by using the components on a phone:
  
  - `NativeSelect` shows its choices on Android in a sheet at the bottom of the screen. They were unstyled rows with no background at the top of it, the first under the status bar.
  - `Toaster` puts toasts at the bottom of the screen, clear of the home indicator. They were drawn where the `Toaster` was written. Put `PortalProvider` from `@hozo/behaviors` around the app: without one, they are at the bottom of the view the `Toaster` is in.
  - A text field keeps its padding when it is focused on Android. The focus ring moved its text and caret to the left.
  - `Carousel` keeps its dots under the slides in a column with room to spare. The slides took all the height.
  - `Drawer` has no border, and no line of the page shows along the edge it stands on.

- [#3227](https://github.com/iray-tno/hozo/pull/3227) [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573) Thanks [@iray-tno](https://github.com/iray-tno)! - The text of an empty `DatePicker`, `DateRangePicker` and `DateTimePicker`, and on React Native the action `ContextMenu` offers a screen reader and the hint of a `Listbox` that takes several, come from `HozoI18nProvider`. They were English whatever the language.

- [#3219](https://github.com/iray-tno/hozo/pull/3219) [`41056db`](https://github.com/iray-tno/hozo/commit/41056db50f3bf67482a1c863b3dc43168dc3f107) Thanks [@iray-tno](https://github.com/iray-tno)! - `Slider` takes `keyStep`: what an arrow key moves by, when a drag has to be finer than a key. It is `step` by default.

- [#3267](https://github.com/iray-tno/hozo/pull/3267) [`9c1b512`](https://github.com/iray-tno/hozo/commit/9c1b512a5b9c8d4bbd91dc3041056c35c2a8234f) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: a `Checkbox` or `Switch` whose label is several children, such as `<Checkbox>Tell {name}</Checkbox>`, or a number, shows it. The label was not drawn. A mixed `Checkbox` with such a label is named by it too.
- Updated dependencies [[`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`b446790`](https://github.com/iray-tno/hozo/commit/b4467905f8fee4f3790dea737aa43e208a519bbb), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`59248ee`](https://github.com/iray-tno/hozo/commit/59248ee3c8a932b4bf3ddfa50e2b80c756968e4c), [`d033429`](https://github.com/iray-tno/hozo/commit/d0334290bc0067d49210910825294d7cf3728e40), [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c), [`8e31400`](https://github.com/iray-tno/hozo/commit/8e31400e6032fe5edcf966524682b091c7438a4b), [`541db38`](https://github.com/iray-tno/hozo/commit/541db383b95b7f4bb38f40bfdf735843a38c3477), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/behaviors@0.13.0
  - @hozo/primitives@0.13.0
  - @hozo/engine@0.13.0
  - @hozo/typography@0.13.0

## 0.12.0

### Minor Changes

- [#3107](https://github.com/iray-tno/hozo/pull/3107) [`d791c49`](https://github.com/iray-tno/hozo/commit/d791c4934670f100d97118d7214584dd59a04b79) Thanks [@iray-tno](https://github.com/iray-tno)! - More `@hozo/ui` components let a class you pass beat their own look, whatever the class is called, on the Web and on React Native: every class prop of `Carousel`, and `className` of `AlertDialog`, `CheckboxGroup`, `RadioGroup`, `Slider`, `Tabs` and `Toaster`. `<Slider className="w-12">` changed nothing, because the component has `w-full` and Tailwind writes that later; `w-px` did work.
  
  On the Web the same now holds for your own wrapper of a built component when its classes make the element scroll (`cx('max-h-60 overflow-y-auto', className)`) or say `flex` without a direction.
  
  A class that had no effect until now can start to apply. The component's `hover:`, `disabled:` and other states still win over it.
  
  **Breaking:** a `@hozo/compiler` older than this release rejects the new `@hozo/patterns` manifest as invalid. Upgrade `@hozo/*` together.

### Patch Changes

- [#3127](https://github.com/iray-tno/hozo/pull/3127) [`737a0ea`](https://github.com/iray-tno/hozo/commit/737a0ea9bca94b8e0f1bbebda1e399608468f8db) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, buttons that cannot be pressed look it in two more components: the previous and next buttons of `Carousel` at either end, and both buttons of `AlertDialog` while it waits for `onConfirm`. Their `disabled:` classes were in the stylesheet and never applied. A `disabled:` class that you pass to one of these, or to the handle of `SortableList`, applies now as well.

- [#3089](https://github.com/iray-tno/hozo/pull/3089) [`a412020`](https://github.com/iray-tno/hozo/commit/a412020828fe5af797138d641162e012ad0870d5) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` and `Listbox` with `multiple` type-check under TypeScript 5 and 6 as they do under 7. `<Listbox multiple options={people} value={names} onValueChange={setNames} />` was an error there, and the type had to be named: `<Listbox<string> …>`. `@hozo/patterns` exports `ListboxSingleProps` and `ListboxMultipleProps`, as it already does for `Combobox`.

- [#3128](https://github.com/iray-tno/hozo/pull/3128) [`ed0d66c`](https://github.com/iray-tno/hozo/commit/ed0d66cf13d74b914fb3d751ecf0d9ca4aaf3967) Thanks [@iray-tno](https://github.com/iray-tno)! - Treat pattern state class lists (`disabledItemClassName`, `currentItemClassName`, `activeItemClassName`, `completedIndicatorClassName`, and peers) in the state tier on the Web, matching React Native and decision 009 ([#3125](https://github.com/iray-tno/hozo/issues/3125)). A caller's base item class now recolours plain items without overriding a disabled, active, current or completed item's look, while a caller's class passed to the state prop still overrides both.

- [#3085](https://github.com/iray-tno/hozo/pull/3085) [`d69b0f8`](https://github.com/iray-tno/hozo/commit/d69b0f808b22e167c4b7bbd50e9005e602715d70) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Chip` with a remove button now looks chosen when it is, and disabled when it is, on the Web and React Native. Before, both looked like any other chip. On the Web, the part with the label also has a focus ring of its own, and it reaches the edge of the chip: a click beside the label used to do nothing.
  
  For a look of your own on such a chip, `has-aria-pressed:` and `has-disabled:` now work on React Native as they do on the Web. The element with `className` is a row round the two buttons, so `aria-pressed:` and `disabled:` do not match it.

- [#3065](https://github.com/iray-tno/hozo/pull/3065) [`d9f6017`](https://github.com/iray-tno/hozo/commit/d9f6017e4fd78e25d372c49a66045a4d6d0797fc) Thanks [@iray-tno](https://github.com/iray-tno)! - In a Windows contrast theme, a shape drawn with a fill alone can now be seen. An accent or danger `Button`, `Badge`, `Avatar`, `Tooltip` and `Skeleton` have a border there, `Separator`, `Splitter`, the rule in `Markdown` and the handle of `BottomSheet` are drawn in the theme's text colour, and a `Spinner` can be seen to turn. An `Avatar`'s status is a shape as well as a colour, `FileDropzone` shows that a file is over it, and `ColorPicker` keeps the colours it offers. The ordinary look and React Native do not change.
- Updated dependencies [[`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5), [`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/primitives@0.12.0
  - @hozo/engine@0.12.0
  - @hozo/behaviors@0.12.0
  - @hozo/typography@0.12.0

## 0.11.0

### Minor Changes

- [#3033](https://github.com/iray-tno/hozo/pull/3033) [`6df9e89`](https://github.com/iray-tno/hozo/commit/6df9e8964ef019830ae9e1a2a68f0aac0e12250f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `WindowedTable` to `@hozo/ui`: `Table`'s look for hundreds of rows, with sorting and row selection. A column of `@hozo/patterns`' `WindowedTable` takes `headerClassName` and `cellClassName`.

- [#3030](https://github.com/iray-tno/hozo/pull/3030) [`3eedcc0`](https://github.com/iray-tno/hozo/commit/3eedcc048a7cf6a554042bec356b5f03e87460b9) Thanks [@iray-tno](https://github.com/iray-tno)! - A column of `WindowedTable` can hold a control in its header (`renderHeader`) and in each cell (`renderControl`), and can say how it is sorted (`sort`). On Android, Tab goes through the table row by row.

### Patch Changes

- [#2934](https://github.com/iray-tno/hozo/pull/2934) [`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `AlertDialog`, a question that needs an answer before anything else, such as confirming a delete. `title` and `description` are required and become its accessible name and description. On the Web its role is `alertdialog` and focus starts on the safe button. Escape and Android's Back decline, and a press on the scrim does nothing. When `onConfirm` returns a promise, both buttons are disabled until it settles. The safe button's default word is the `hozo.alertDialog.cancel` message.

- [#3006](https://github.com/iray-tno/hozo/pull/3006) [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c) Thanks [@iray-tno](https://github.com/iray-tno)! - `Alert` takes a `title`, an `action` and an `onDismiss`, which draws a dismiss button named after the alert. What is announced is the title and the message, not the buttons. An alert with none of the three renders as before.

- [#2951](https://github.com/iray-tno/hozo/pull/2951) [`6ae026f`](https://github.com/iray-tno/hozo/commit/6ae026f746c85943de4c85f48c26981c06d004d2) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `CheckboxGroup`: several checkboxes under one question, with an optional box that chooses all of them and is mixed while some are chosen. A disabled option keeps its value and does not count towards "all". `Checkbox` takes `accessibilityHint` and `invalid`. On Android, a mixed `Checkbox` now keeps its name: TalkBack said only "mixed".

- [#3007](https://github.com/iray-tno/hozo/pull/3007) [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` takes `multiple`: the list stays open after a choice, what is chosen is listed before the field with a remove button each, and Backspace in an empty field removes the last. `value` and `onValueChange` then hold an array, as `Listbox`'s do. A `Combobox` without it renders as before.

- [#2945](https://github.com/iray-tno/hozo/pull/2945) [`9cc7d7a`](https://github.com/iray-tno/hozo/commit/9cc7d7a20d6070270cb0ec94001d18138fb2e39b) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, Enter that accepts an IME conversion no longer calls `TextInput`'s `onSubmitEditing`, so a Japanese, Chinese or Korean word is not submitted half converted. `Combobox` and `CommandPalette` leave the IME its arrow keys, Enter and Escape too.

- [#2962](https://github.com/iray-tno/hozo/pull/2962) [`51c0c2d`](https://github.com/iray-tno/hozo/commit/51c0c2d4ba686516caa9a1442246fef7d21c7d6b) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `BottomSheet`, `Dialog`, `AlertDialog` and `Drawer` stay above the keyboard. A field in a sheet was behind it, and so were the lower part of a tall dialog and its buttons. A `Dialog` whose classes include `overflow-y-auto`, as the one in `@hozo/ui` does, now scrolls on React Native too.

- [#2940](https://github.com/iray-tno/hozo/pull/2940) [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add opt-in `HozoNativeControlsProvider` and `useHozoNativeControls` seam in `@hozo/behaviors` and wire it into the React Native halves of `Switch`, `Slider`, `BottomSheet`, `Menu`, `DatePicker`, and `NativeSelect` so applications can plug in platform-native controls (such as `@expo/ui` SwiftUI / Jetpack Compose adapters) with automatic fallback to Hozo's built-in accessible controls and zero changes to Web or default Native output.

- [#2952](https://github.com/iray-tno/hozo/pull/2952) [`2ebaf4c`](https://github.com/iray-tno/hozo/commit/2ebaf4cfdf3d5814cea9a6d1edc044ed69cbf8b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Select`: a field that opens a list to choose one option from, with groups, descriptions and icons, styled by your theme. The list is a sheet on React Native. `name` submits the value in a Web form.

- [#2844](https://github.com/iray-tno/hozo/pull/2844) [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5) Thanks [@iray-tno](https://github.com/iray-tno)! - Add windowed vertical `SortableList` support via `rowHeight` and `overscan` props (and O(1) window geometry helpers in `@hozo/behaviors`), keeping mounted DOM and React Native views bounded while pinning the active row across auto-scroll, keyboard moves, and screen-reader actions.

- [#3012](https://github.com/iray-tno/hozo/pull/3012) [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b) Thanks [@iray-tno](https://github.com/iray-tno)! - `Table` can sort and choose rows. `TableSortHead` is a header that is a button, with `aria-sort` on the Web and the direction in its name on React Native. `useRowSelection` holds which rows are chosen, for the checkboxes `TableSelectHead` and `TableSelectCell` draw. The application puts its own rows in order. A table that uses none of them renders as before.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`9cc7d7a`](https://github.com/iray-tno/hozo/commit/9cc7d7a20d6070270cb0ec94001d18138fb2e39b), [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b), [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b)]:
  - @hozo/behaviors@0.11.0
  - @hozo/primitives@0.11.0
  - @hozo/engine@0.11.0
  - @hozo/typography@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.10.1
  - @hozo/engine@0.10.1
  - @hozo/primitives@0.10.1
  - @hozo/typography@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`61abbfe`](https://github.com/iray-tno/hozo/commit/61abbfe509496dc2466ea6b26cac86c7da96ce1e), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0
  - @hozo/primitives@0.10.0
  - @hozo/typography@0.10.0
  - @hozo/behaviors@0.10.0

## 0.9.0

### Minor Changes

- [#2795](https://github.com/iray-tno/hozo/pull/2795) [`812a88e`](https://github.com/iray-tno/hozo/commit/812a88eaae4db79f8a0e1356eb765593f14847be) Thanks [@iray-tno](https://github.com/iray-tno)! - `Dialog` takes `scrimClassName`: a scrim drawn as an element inside the dialog
  instead of `::backdrop`. It carries the dialog's `data-state`, and the dialog
  waits for its exit, so the scrim can fade out with the panel.
  `closeOnBackdropPress` takes a press on it, which also makes that prop work for
  a dialog that fills the window. On React Native it is a layer behind the panel.
  
  `@hozo/ui`'s `Dialog` does not take it: that one is the panel itself, with its
  own scrim.
  
  `open:` on a `Dialog` no longer warns that it can never apply.

- [#2793](https://github.com/iray-tno/hozo/pull/2793) [`09cf1d5`](https://github.com/iray-tno/hozo/commit/09cf1d5b618b57b636ab308ea292c6981d3e797a) Thanks [@iray-tno](https://github.com/iray-tno)! - `SortableList` slides its rows when the app changes the order itself, not only
  when a row is dropped or moved by its handle: an undo, a "Sort" button or a
  shortcut in a row's own field. Reduced motion turns it off, as it does the other
  slides.
  
  It also takes `ordered`, which renders `<ol>` on the Web, as `List` does.

### Patch Changes

- [#2801](https://github.com/iray-tno/hozo/pull/2801) [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack no longer counts the rows of a `Table` or `WindowedTable` inside a `FlatList` as items of that list. A cell was read as "Coffee, 1 of 60".

- [#2804](https://github.com/iray-tno/hozo/pull/2804) [`784eed3`](https://github.com/iray-tno/hozo/commit/784eed3d11654c697fd37245ea46c1cc24b2dc93) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack says the shape of a `WindowedTable`, "In grid Orders, over a hundred rows, 3 columns", and then the row and the column as either changes, also on a row far past the mounted window. The column's name is no longer part of a cell's own name there, because TalkBack already says it.
- Updated dependencies [[`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/primitives@0.9.0
  - @hozo/engine@0.9.0
  - @hozo/typography@0.9.0
  - @hozo/behaviors@0.9.0

## 0.8.0

### Minor Changes

- [#2582](https://github.com/iray-tno/hozo/pull/2582) [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020) Thanks [@iray-tno](https://github.com/iray-tno)! - Add optional `detail?: string` to `HozoCommand` (announced with the command label, excluded from ranking) and a matching `detailClassName` / `detailStyle` slot on `CommandPalette` across Web, Native, compiler style-slots lowering, and `@hozo/ui`.

- [#2738](https://github.com/iray-tno/hozo/pull/2738) [`c6e5579`](https://github.com/iray-tno/hozo/commit/c6e5579469e3ced8fc1481424166000bfe4c830a) Thanks [@iray-tno](https://github.com/iray-tno)! - `SortableList` takes `scrollRef`, the ref of the `ScrollView` it is in. With it,
  dragging a row near the view's edge scrolls it on Native, as the Web already
  does on its own. The Web accepts the prop and ignores it.

- [#2738](https://github.com/iray-tno/hozo/pull/2738) [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba) Thanks [@iray-tno](https://github.com/iray-tno)! - On Web, dragging a `SortableList` row near the edge of the box it scrolls in,
  or of the window, scrolls it, so a row can reach any position in a list longer
  than what is visible. It scrolls faster the nearer the pointer is to the edge
  and stops where the list ends. A row also stays under the pointer when the list
  is scrolled with the wheel during a drag. `@hozo/behaviors` exports the speed
  as `sortableScrollSpeed`.

- [#2759](https://github.com/iray-tno/hozo/pull/2759) [`116f12c`](https://github.com/iray-tno/hozo/commit/116f12cfc382b33525b9ad359ac44a983f16535e) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, `SortableList` takes `layout="horizontal"` and `layout="grid"` as
  on the Web. A horizontal list scrolls the horizontal `ScrollView` passed as
  `scrollRef`, and outside a vertical list the screen reader's actions read
  "Move earlier", "Move later", "Move to start" and "Move to end".

- [#2752](https://github.com/iray-tno/hozo/pull/2752) [`02e09e6`](https://github.com/iray-tno/hozo/commit/02e09e6bca6b96e21b07116259a9edc01dbd1385) Thanks [@iray-tno](https://github.com/iray-tno)! - On Web, `SortableList` takes `layout="horizontal"` or `layout="grid"` for rows
  that `className` or `style` lays out side by side or in lines that wrap.
  Dragging, the arrow keys and scrolling follow the layout and the writing
  direction. A list that is itself the scrolling box now scrolls during a drag
  too.

- [#2712](https://github.com/iray-tno/hozo/pull/2712) [`4ac2645`](https://github.com/iray-tno/hozo/commit/4ac264586218c0d923c5c346dbd5678e0f641b03) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `SortableList` and `SortableHandle`, a list the user reorders by dragging a
  handle, on Web and Native with one API (RFC 023). The list is controlled: it
  reports `{ key, from, to }` through `onReorder` and renders the order you pass
  back, so an app can refuse a move. Rows slide into place on both platforms,
  and not under reduced motion. On Web a handle is a button that picks its row up
  with Space or Enter, moves it with the arrow keys, and drops it with Space,
  Enter or Tab, with every step announced; Alt+arrow moves a row one place
  without picking it up. On Native the handle offers Move up, Move down, Move to
  top and Move to bottom as accessibility actions, so TalkBack and VoiceOver can
  reorder without a drag.

- [#2766](https://github.com/iray-tno/hozo/pull/2766) [`53a39b0`](https://github.com/iray-tno/hozo/commit/53a39b04ddac82d93d01ccc2b4f2e6c1b7c06aea) Thanks [@iray-tno](https://github.com/iray-tno)! - `SortableList` takes `renderPreview`, for something other than the row to follow
  the pointer during a drag. The row stays in the list, in the place it would
  land.

- [#2766](https://github.com/iray-tno/hozo/pull/2766) [`14d55df`](https://github.com/iray-tno/hozo/commit/14d55dfc0e5c1cc33658dc1790d065af1e4bbd01) Thanks [@iray-tno](https://github.com/iray-tno)! - `SortableScope` lets rows move between the `SortableList`s in it, on Web and
  Native. Give each list an `id`; a move between lists calls the scope's
  `onMove` with `{ key, from: { list, index }, to: { list, index } }`. By
  keyboard, `[` and `]` take a picked-up row to the list before or after, and
  on Native the handle offers "Move to {list}" to a screen reader.

- [#2770](https://github.com/iray-tno/hozo/pull/2770) [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c) Thanks [@iray-tno](https://github.com/iray-tno)! - `SortableTarget` is something a `SortableList` row is dropped on, such as a
  folder or a trash can, in the same `SortableScope`. It is reached by pointer,
  by `[` and `]`, and on Native by a "Drop on {target}" action, and calls its
  `onDrop` with `{ key, from }`.
  
  A dragged row is now followed from where it was pressed, not from the middle
  of its handle: which list or target it is over, and which edge scrolls, go by
  the pointer itself. `useDrag1D` tells `canStart` that point.

### Patch Changes

- [#2695](https://github.com/iray-tno/hozo/pull/2695) [`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e) Thanks [@iray-tno](https://github.com/iray-tno)! - `Carousel` takes `picker`: a row of buttons after the slides, one per slide, to go straight to it. Each is named "Slide 2 of 3", and the current one is `aria-current` on the Web and selected on React Native. It is off by default. `@hozo/ui` draws each as an 8-pixel dot inside a 24-pixel target.

- [#2675](https://github.com/iray-tno/hozo/pull/2675) [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Carousel`, slides shown one at a time. On the Web it is a named carousel landmark, with previous and next before the slides, each slide a group named "2 of 3" in a polite live region, and a touch swipe that moves as the buttons do. On React Native the slides page under a finger, previous and next do the same for a screen reader, only the slide shown is in the accessibility tree, and pressing next announces the new position. Nothing rotates on its own. `@hozo/ui` draws it on a surface, with the controls and position in a row above the slides.

- [#2635](https://github.com/iray-tno/hozo/pull/2635) [`5c5e030`](https://github.com/iray-tno/hozo/commit/5c5e030fda14c77ccccba767fd76cf3e8422f433) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, `CodeBlock`'s `scrollToLine` now reaches a line far past the mounted ones in a windowed block. Once one row of each kind has been measured, the list is given every row's offset, so it jumps straight to the line instead of crawling there a batch at a time; the line is then mounted in time to be focused. Lines that wrap, or rows that turn out not to match, keep the old behaviour. `scrollToLine` also no longer focuses the hidden copy of the widest line, which reads nothing.

- [#2622](https://github.com/iray-tno/hozo/pull/2622) [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06) Thanks [@iray-tno](https://github.com/iray-tno)! - `CodeBlock` takes a `ref` to a new `CodeBlockHandle`. Its `scrollToLine(line)` scrolls the block until that line is in the middle, on the Web and on React Native, whether or not the block is windowed. `line` is the number the gutter shows; a number past either end goes to that end. On React Native it also moves screen-reader focus to the line, so TalkBack or VoiceOver reads it and goes on from there.

- [#2677](https://github.com/iray-tno/hozo/pull/2677) [`eacd641`](https://github.com/iray-tno/hozo/commit/eacd641e0aaf9d496ab306bbc50db028a5a3559a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ContextMenu`, a menu for a region. On the Web, a right-click opens it at the pointer, and Shift+F10 or the Menu key opens it from inside the region. On React Native, a long press opens it, and a screen reader is offered the same thing as a long-press action named after the menu. What opens is the menu `Menu` opens, with the same keys and focus. `@hozo/ui` draws it with Menu's panel and items.

- [#2661](https://github.com/iray-tno/hozo/pull/2661) [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc) Thanks [@iray-tno](https://github.com/iray-tno)! - Add toasts to `@hozo/patterns`: `ToastProvider` keeps the queue, `useToast().show(message, { tone, action, duration })` adds to it, and `ToastViewport` draws it. A toast's clock stops while it is hovered or focused or the page is hidden, and resumes with the time it had left. On React Native, a toast with an action stays while a screen reader is on, and every toast lasts at least Android's accessibility timeout. Messages are announced (a live region on the Web and Android, `announceForAccessibility` on iOS); focus never moves to a toast. New translatable messages: `hozo.toast.region` and `hozo.toast.dismiss`.

- [#2772](https://github.com/iray-tno/hozo/pull/2772) [`5c9c6cb`](https://github.com/iray-tno/hozo/commit/5c9c6cb41a7c726a4cd1a672ee709f5754a679ff) Thanks [@iray-tno](https://github.com/iray-tno)! - Moving a `SortableList` row on Native by a screen reader's actions keeps the
  screen reader on that row. With TalkBack, a move up left it on the first thing
  on the screen, so the row could not be moved again without finding it.

- [#2752](https://github.com/iray-tno/hozo/pull/2752) [`f4e5dc8`](https://github.com/iray-tno/hozo/commit/f4e5dc8d7036dc1c3eefa7e54d3640755df654ef) Thanks [@iray-tno](https://github.com/iray-tno)! - On Web, a `SortableList` row moved with the arrow keys is now scrolled into
  view. It used to slide out of the box or window and keep going unseen.
- Updated dependencies [[`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06), [`4d391e8`](https://github.com/iray-tno/hozo/commit/4d391e8a7b97a4af52009fa92badad13cdbc00b5), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`90e359d`](https://github.com/iray-tno/hozo/commit/90e359d0d4b7f0004fef0bf23cf4cd62bdcd47df), [`7e1d91f`](https://github.com/iray-tno/hozo/commit/7e1d91fc3acb60237c0306b1bc1c10da4921990d), [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4), [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc), [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed), [`d61b4c5`](https://github.com/iray-tno/hozo/commit/d61b4c59c22f48f71fdc04e2a63102162d7bd155), [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba), [`7ec236a`](https://github.com/iray-tno/hozo/commit/7ec236a71f8e6255287ada27b656c3bc5690b42b), [`cd260f5`](https://github.com/iray-tno/hozo/commit/cd260f53623d6f05c6ba4cf719fc6726e38d7dd9), [`4e36be3`](https://github.com/iray-tno/hozo/commit/4e36be3602f7143a5912f5a5f060f1159deb09c7), [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c), [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a), [`a8cb00a`](https://github.com/iray-tno/hozo/commit/a8cb00a84315613a541f826b18762e6ae3b94907), [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2), [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f), [`78171d1`](https://github.com/iray-tno/hozo/commit/78171d1ec6b07915a0332588a28cd26bfd4e070d), [`30f1b48`](https://github.com/iray-tno/hozo/commit/30f1b4815a86fd4c56782b3e9fa3f0caa30fb249), [`3c73f23`](https://github.com/iray-tno/hozo/commit/3c73f23ed9911530d4b405f9e05579588212d897)]:
  - @hozo/behaviors@0.8.0
  - @hozo/typography@0.8.0
  - @hozo/primitives@0.8.0
  - @hozo/engine@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [[`10429e5`](https://github.com/iray-tno/hozo/commit/10429e5d7a77a20871d44ac083b0b4d7edcd2606), [`6759f8f`](https://github.com/iray-tno/hozo/commit/6759f8f1affb9cb6f99c7843572f8233882ca6f9), [`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f), [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2), [`9537e9f`](https://github.com/iray-tno/hozo/commit/9537e9fc50b274fdea963cf77156a81e69c13eb9), [`fdbc72e`](https://github.com/iray-tno/hozo/commit/fdbc72ee173d418bcff8612fc776d13edfcc4c63), [`2b1adb0`](https://github.com/iray-tno/hozo/commit/2b1adb03f20481df688f537f3812c05f47d5c4f2)]:
  - @hozo/primitives@0.7.0
  - @hozo/engine@0.7.0
  - @hozo/typography@0.7.0
  - @hozo/behaviors@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [[`44a8f8c`](https://github.com/iray-tno/hozo/commit/44a8f8c100cf5bcc5eb2ebd46573891eca4264e9), [`ffba3d5`](https://github.com/iray-tno/hozo/commit/ffba3d5f258b839d78a704f53d608063f799d913), [`bace67a`](https://github.com/iray-tno/hozo/commit/bace67ab73e78d35dce0bf2e0a856f79e807d620), [`dd5e2b0`](https://github.com/iray-tno/hozo/commit/dd5e2b07654c656ec278c16cf7290e65df06471e), [`c511943`](https://github.com/iray-tno/hozo/commit/c511943cdde0aff8deb44af394b79ea88d99710a), [`4d7cd69`](https://github.com/iray-tno/hozo/commit/4d7cd69db6a3cd7aca172c6abfb57aa5272298d9), [`4793350`](https://github.com/iray-tno/hozo/commit/479335089239cb0eb5f6a7814f490af06ca1bc2e), [`9aa5245`](https://github.com/iray-tno/hozo/commit/9aa52454f4332e93409bb6c4a9a7f658398cfad6), [`9fabdd4`](https://github.com/iray-tno/hozo/commit/9fabdd4c0c2b03e7612d26a5ea41890918dd4450), [`09f13ad`](https://github.com/iray-tno/hozo/commit/09f13ad2eddfbd1d76a79533f67057df6cff5569), [`ec0aa3f`](https://github.com/iray-tno/hozo/commit/ec0aa3f460ce508b34d8dfb5429ebe1b0a2c17de), [`514676d`](https://github.com/iray-tno/hozo/commit/514676d9447bf70a5089137bb7f80d9faac71598)]:
  - @hozo/engine@0.6.0
  - @hozo/primitives@0.6.0
  - @hozo/typography@0.6.0
  - @hozo/behaviors@0.6.0

## 0.5.1

### Patch Changes

- [#2259](https://github.com/iray-tno/hozo/pull/2259) [`f5df34f`](https://github.com/iray-tno/hozo/commit/f5df34f217907007af93a1a3edb801a1009733e8) Thanks [@iray-tno](https://github.com/iray-tno)! - Pressing the trigger of an open `Popover` now closes it. The press used to close the panel on `pointerdown` and reopen it on the `click` that followed, so the trigger could open the panel but never close it. This also fixes `@hozo/ui`'s `Popover`, which is built on this one.
- Updated dependencies [[`cf3f4f0`](https://github.com/iray-tno/hozo/commit/cf3f4f0ab1dea633d5709a4a8efd2361de69c7d3), [`e908356`](https://github.com/iray-tno/hozo/commit/e908356bcdacc1810533237abaf9bf061bd1223d)]:
  - @hozo/behaviors@0.5.1
  - @hozo/engine@0.5.1
  - @hozo/primitives@0.5.1
  - @hozo/typography@0.5.1

## 0.5.0

### Minor Changes

- [#2080](https://github.com/iray-tno/hozo/pull/2080) [`8e7ebb0`](https://github.com/iray-tno/hozo/commit/8e7ebb0db6f0712b255717e8041a692a719dde23) Thanks [@iray-tno](https://github.com/iray-tno)! - `@hozo/patterns`, `@hozo/form` and `@hozo/ui` now ship version 2 of `hozo.manifest.json`. It carries the package's exports, with the compiler primitive each one is where it is one, the owner contracts per class prop, `textPublish` (the pattern components that render a string child inside a `View`), the classes the package's own code requests, its class joiners, and whether its sources are compiled by the consumer. `@hozo/form` ships a manifest for the first time.
  
  The compiler reads `textForwarding` from version 1 and version 2 alike, and still reads the version 1 files that `hozo manifest` writes. A compiler from before this release reads nothing from a version 2 manifest, so upgrade `@hozo/compiler` together with these packages, or text styles handed to a nested Text from `@hozo/ui`'s components are lost on React Native.

- [#2134](https://github.com/iray-tno/hozo/pull/2134) [`b3cd864`](https://github.com/iray-tno/hozo/commit/b3cd864b49f275244b24f31227ec1f592b6f2e89) Thanks [@iray-tno](https://github.com/iray-tno)! - Add WindowedTable for data with declared column widths and a fixed row height.
  Native renders rows through HozoFlatList; Web keeps every row in a semantic table.

### Patch Changes

- [#1770](https://github.com/iray-tno/hozo/pull/1770) [`1585408`](https://github.com/iray-tno/hozo/commit/1585408e2fa23581c6b4b9a51fc8fc978d7e035b) Thanks [@iray-tno](https://github.com/iray-tno)! - `Dialog` takes `closeOnBackdropPress`, off by default, which calls `onClose` when the backdrop around the panel is pressed. On the Web a press on the panel's own padding, or a drag that starts in the panel and ends outside, does not count. On React Native a press layer under the panel, hidden from screen readers, calls `onClose`.

- [#1770](https://github.com/iray-tno/hozo/pull/1770) [`14a5d69`](https://github.com/iray-tno/hozo/commit/14a5d69df011aefe076fe95ce9f4e539e63dbcf6) Thanks [@iray-tno](https://github.com/iray-tno)! - `Dialog` on the Web stays shown while it animates out. When `open` turns false it sets `data-state="closed"`, waits for the transition or animation that starts, then calls `close()` and restores focus. With no exit in the stylesheet it closes at once, as before. A Dialog unmounted while open now gives focus back too.

- [#1770](https://github.com/iray-tno/hozo/pull/1770) [`fd2f761`](https://github.com/iray-tno/hozo/commit/fd2f7613690fd5d95a78abc9bbdfd5cf3e7ccec4) Thanks [@iray-tno](https://github.com/iray-tno)! - `Dialog` takes `accessibilityLabelledBy`, the id of an element inside that names it, so a dialog named by its heading does not repeat the heading in `accessibilityLabel`. It becomes `aria-labelledby` on the Web, where it wins over `accessibilityLabel`. On React Native it reaches Android, and `accessibilityLabel` is kept beside it, because iOS has no equivalent.

- [#1728](https://github.com/iray-tno/hozo/pull/1728) [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d) Thanks [@iray-tno](https://github.com/iray-tno)! - A mouse press on a `Splitter` or `ResizablePane` handle, a `BottomSheet` drag handle or a `Slider` no longer leaves it `:focus-visible` in Chromium. It is still focused, so the arrow keys work straight after a drag, but a keyboard focus ring no longer stays lit after every mouse drag.

- [#2245](https://github.com/iray-tno/hozo/pull/2245) [`92dd0bf`](https://github.com/iray-tno/hozo/commit/92dd0bfd1da00d8d94ab6e62d6643c4b4a32b7e7) Thanks [@iray-tno](https://github.com/iray-tno)! - Declare Drawer, BottomSheet and NativeSelect's Native scrims as Pressable hosts in their styling contracts. Prepared resting styles and runtime interaction styles continue to use their existing paths.

- [#2113](https://github.com/iray-tno/hozo/pull/2113) [`42d209a`](https://github.com/iray-tno/hozo/commit/42d209a28c68625bd53c9020a72d4aed4ca38008) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `data-hozo-state=open` / `data-hozo-state=closed` owner facts, data-only `View` shapes, and `heading` Web host support, and route all five `Accordion` slots through audited owner contracts on Web and Native.

- [#2140](https://github.com/iray-tno/hozo/pull/2140) [`5b34340`](https://github.com/iray-tno/hozo/commit/5b34340442f3b965a2ab2478a2126976cc2083c2) Thanks [@iray-tno](https://github.com/iray-tno)! - Compile static `Alert` and `Tooltip` root `className` literals through audited owner contracts on Web and Native instead of resolving them via `hozoClasses` at runtime.

- [#2123](https://github.com/iray-tno/hozo/pull/2123) [`b506b18`](https://github.com/iray-tno/hozo/commit/b506b1878a8cbb9cd2bf51f53dab020270562553) Thanks [@iray-tno](https://github.com/iray-tno)! - Allow stateless `span` Web hosts for `View` owners and route all four `BottomSheet` slots (`scrimClassName`, `sheetClassName`, `handleClassName`, `handleBarClassName`) through audited owner contracts on Web and Native by default.

- [#2123](https://github.com/iray-tno/hozo/pull/2123) [`81d27ab`](https://github.com/iray-tno/hozo/commit/81d27ab01c4b732472499d098c847210355bad53) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `data-code-mark*` owner facts and `figure` / `figcaption` Web host support, and route all eight `CodeBlock` slots (`className`, `lineClassName`, `gutterClassName`, `insClassName`, `delClassName`, `markClassName`, `copyClassName`, `captionClassName`) through audited owner contracts on Web and Native by default.

- [#2102](https://github.com/iray-tno/hozo/pull/2102) [`f12c2ce`](https://github.com/iray-tno/hozo/commit/f12c2ce32150fc8a8fb8df93a8935fed65b46105) Thanks [@iray-tno](https://github.com/iray-tno)! - Route `Drawer` `scrimClassName` and `panelClassName` through audited `@hozo/patterns` owner contracts and the Native prepared-style carrier path by default.

- [#2102](https://github.com/iray-tno/hozo/pull/2102) [`7a2afc1`](https://github.com/iray-tno/hozo/commit/7a2afc14f3e738bbe31afc3a65a4dba03c0e7783) Thanks [@iray-tno](https://github.com/iray-tno)! - Route `Popover` `triggerClassName` and `panelClassName` literals through audited owner contracts on Web and Native.

- [#2102](https://github.com/iray-tno/hozo/pull/2102) [`27537d4`](https://github.com/iray-tno/hozo/commit/27537d4b7e3333b193d60304e749be53ed9de4ff) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `aria-checked` owner fact and ARIA interactive `div` host support, and route `RadioGroup` `optionClassName` literals through audited owner contracts on Web and Native.

- [#2113](https://github.com/iray-tno/hozo/pull/2113) [`4d5c352`](https://github.com/iray-tno/hozo/commit/4d5c35264598f870cfb6b5687e237bd9af03cb41) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `section` Web host support and route `ResizablePane` `className`, `paneClassName`, and `handleClassName` literals through audited owner contracts on Web and Native.

- [#2140](https://github.com/iray-tno/hozo/pull/2140) [`08f95e3`](https://github.com/iray-tno/hozo/commit/08f95e344e8efe417430d9a676e96a8ac9f46b52) Thanks [@iray-tno](https://github.com/iray-tno)! - Route `Accordion`, `BottomSheet`, `Drawer`, and `Popover` root `className` slots through audited owner contracts on Web and Native by default.

- [#2140](https://github.com/iray-tno/hozo/pull/2140) [`1621dc6`](https://github.com/iray-tno/hozo/commit/1621dc6ac4b182d3ee6ced3e8167ba9d922feb07) Thanks [@iray-tno](https://github.com/iray-tno)! - Route `RadioGroup`, `Slider`, `Tabs`, and `Tree` root `className` slots through audited owner contracts on Web and Native by default.

- [#2113](https://github.com/iray-tno/hozo/pull/2113) [`99f46c1`](https://github.com/iray-tno/hozo/commit/99f46c196afb2a77572c41db22b4169163cffb48) Thanks [@iray-tno](https://github.com/iray-tno)! - Allow focus-only interactive `View` shapes and route `Slider` `thumbClassName`, `fillClassName`, and `railClassName` literals through audited owner contracts on Web and Native.

- [#2113](https://github.com/iray-tno/hozo/pull/2113) [`42e3b9e`](https://github.com/iray-tno/hozo/commit/42e3b9ef734f5304436a5ccbb1136d79b7d5c033) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `data-dragging` and `data-collapsed` owner facts and route `Splitter` `className` literals through audited owner contracts on Web and Native.

- [#2123](https://github.com/iray-tno/hozo/pull/2123) [`6e69d43`](https://github.com/iray-tno/hozo/commit/6e69d43e99239ccf5263d7690739621f2946c767) Thanks [@iray-tno](https://github.com/iray-tno)! - Route all three `Tabs` slots (`tabListClassName`, `tabClassName`, `panelClassName`) through audited owner contracts on Web and Native by default.

- [#2140](https://github.com/iray-tno/hozo/pull/2140) [`efcd384`](https://github.com/iray-tno/hozo/commit/efcd3845c0dc073439bc8458c734ac62fa98b215) Thanks [@iray-tno](https://github.com/iray-tno)! - Compile static `Checkbox` and `Switch` root `className` literals through audited owner contracts on Web and Native, including `data-hozo-state={checked,unchecked,mixed}` facts, instead of resolving them via `hozoClasses` at runtime.

- [#2140](https://github.com/iray-tno/hozo/pull/2140) [`78f638c`](https://github.com/iray-tno/hozo/commit/78f638ce8383370c956074530c05a9db04856d64) Thanks [@iray-tno](https://github.com/iray-tno)! - Promote `Toolbar.root` to `audited` and route static `Toolbar` root `className` literals through the prepared owner contract by default on Web and Native.

- [#2102](https://github.com/iray-tno/hozo/pull/2102) [`cd0e5fd`](https://github.com/iray-tno/hozo/commit/cd0e5fd3e6c151d55917cb6eba0f3b5dde96fb52) Thanks [@iray-tno](https://github.com/iray-tno)! - Route `Tree` `rowClassName` literals through audited owner contracts on Web and Native.

- [#1760](https://github.com/iray-tno/hozo/pull/1760) [`b4cc4f6`](https://github.com/iray-tno/hozo/commit/b4cc4f6b4941ed6f9fb63ff1f942dad781b760e5) Thanks [@iray-tno](https://github.com/iray-tno)! - `Popover` is exported from `@hozo/core`, as `Dialog` and `Menu` are. Its trigger takes `triggerAccessibilityLabel`, `triggerAccessibilityHint` and `triggerTestID`, so an icon-only trigger has a name of its own and a test id, on the Web and on React Native.

- [#2154](https://github.com/iray-tno/hozo/pull/2154) [`d85fee1`](https://github.com/iray-tno/hozo/commit/d85fee1b6162dde219133022cc3833f74768164a) Thanks [@iray-tno](https://github.com/iray-tno)! - Audit `CommandPalette` (`className`, `scrimClassName`, `panelClassName`, `listClassName`) with `NonControl` constant facts on Web and Native, and stop inventing Native pointer interaction on its decorative scrim.

- [#2154](https://github.com/iray-tno/hozo/pull/2154) [`135e8f2`](https://github.com/iray-tno/hozo/commit/135e8f2d7746b69e9643ba3748002bf354559215) Thanks [@iray-tno](https://github.com/iray-tno)! - Audit `Avatar`, `Pagination`, and `Stepper` root `className` slots with `NonControl` constant facts on Web and Native.

- [#2154](https://github.com/iray-tno/hozo/pull/2154) [`e75af0b`](https://github.com/iray-tno/hozo/commit/e75af0ba22c10d74b67026272c704bc0e9fba7ab) Thanks [@iray-tno](https://github.com/iray-tno)! - Audit `ColorPicker` (`className`, `sliderClassName`) and `Dialog` (`className`) slots with `NonControl` constant facts on Web and Native.

- [#2059](https://github.com/iray-tno/hozo/pull/2059) [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe) Thanks [@iray-tno](https://github.com/iray-tno)! - RFC 006's whole-component Native text inheritance route is removed, now that [decision 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md) is the default. The internal `textInheritance` and `textStatic` compile options are gone. So are the generated components that only that route emitted: `HozoInheritedText`, `HozoInheritedView`, `HozoInheritedRelativeText`, `HozoInheritedPressable` and `HozoInheritedLabel`, with their `@hozo/core/generated/*` and `@hozo/primitives/generated/*` entries. Compiled output never referred to them unless the internal option was set. Native Chip's internal `hozoInheritedLabel` and `hozoInheritedText` props are gone too, along with the colour-motion field of the inheritance protocol, which only RFC 006's pressable published.
- Updated dependencies [[`e5c848d`](https://github.com/iray-tno/hozo/commit/e5c848de8f4ff732fc7fc4a2d343e34938df1800), [`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e), [`ba5beaf`](https://github.com/iray-tno/hozo/commit/ba5beaf2fbaff50a5b6bb1595ee156cae9dd5a1c), [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d), [`0001fc4`](https://github.com/iray-tno/hozo/commit/0001fc442e38955770974fb5377002e4deb4b95f), [`ed04074`](https://github.com/iray-tno/hozo/commit/ed04074de82890b87590afb537a0bea99b2751a7), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`052b447`](https://github.com/iray-tno/hozo/commit/052b447351a669a12c5b8ced61bef5d07dc8a604), [`43680e3`](https://github.com/iray-tno/hozo/commit/43680e3643ba9f3f6e01f5c7aa885feb8e5c7b04), [`35cc5c3`](https://github.com/iray-tno/hozo/commit/35cc5c31ce90497de9a6f345e884af2d20a6bc60), [`b4bc0e3`](https://github.com/iray-tno/hozo/commit/b4bc0e3bec63c02a0d97b55b256714985385372f), [`5c823ee`](https://github.com/iray-tno/hozo/commit/5c823ee87f1996f7011290af68702ef7f19e5388), [`70643e9`](https://github.com/iray-tno/hozo/commit/70643e959d229a75fcdbd1316f9a972efb4a2622), [`9a5c4ac`](https://github.com/iray-tno/hozo/commit/9a5c4ac57fdc996649a323c72b4be55aeb221cd7), [`3a3a8d5`](https://github.com/iray-tno/hozo/commit/3a3a8d52d64d0d580d9afaa298977c5c33f295f2), [`81d27ab`](https://github.com/iray-tno/hozo/commit/81d27ab01c4b732472499d098c847210355bad53), [`45eda5b`](https://github.com/iray-tno/hozo/commit/45eda5b451bdf1449c7c16172c03b2a9e743aaa6), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`4f62450`](https://github.com/iray-tno/hozo/commit/4f624503a4fb9f4af6f699f7d2deb55b69a72c36), [`ddd7c73`](https://github.com/iray-tno/hozo/commit/ddd7c73d09768ad8fbcf55c40859729b7271ea1a), [`2d28017`](https://github.com/iray-tno/hozo/commit/2d2801735d14c61193610e74bc6178f15b79d07e), [`cabc969`](https://github.com/iray-tno/hozo/commit/cabc9695ae805afa2c690aebcad5657f76f95eac), [`3f1754a`](https://github.com/iray-tno/hozo/commit/3f1754a523e62dc44ccc3da7294e9510e5203302), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/primitives@0.5.0
  - @hozo/engine@0.5.0
  - @hozo/behaviors@0.5.0
  - @hozo/typography@0.5.0

## 0.4.0

### Minor Changes

- [#1473](https://github.com/iray-tno/hozo/pull/1473) [`3ad9a9d`](https://github.com/iray-tno/hozo/commit/3ad9a9d10138f5aafa64d80971e628ab4434aa03) Thanks [@iray-tno](https://github.com/iray-tno)! - Accordion panels can animate opening and closing. The pattern now wraps each panel's content in a node of its own (`panelContentClassName`, and `panelContentStyle` on Native) and gives the Web panel its content's measured height as `--hozo-panel-height`; a closing panel is `inert` until its exit transition ends and then `hidden`. On Native, a panel whose classes ask for a `height` transition grows and shrinks through `HozoAnimated` and is removed when it reaches `0`. `@hozo/ui`'s Accordion uses this for a 200ms height transition, with its padding moved to the content node, and opens and closes at once under reduced motion.

- [#1462](https://github.com/iray-tno/hozo/pull/1462) [`0b1a810`](https://github.com/iray-tno/hozo/commit/0b1a810adccf701a2b1ec76b9cc61af484e7282d) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, a control indicator part (a switch's track and thumb, a checkbox's box and tick) whose classes ask for a transition now animates to its new look through `HozoAnimated`, following reduced motion; one whose classes ask for none is the plain `View` it was.

- [#1243](https://github.com/iray-tno/hozo/pull/1243) [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a portable one-axis drag behavior, Splitter and ResizablePane. Panes resize with captured pointer drags, Web keyboard commands and Native accessibility actions, support logical sides and collapse/restore, and expose change/commit callbacks for application-owned persistence.

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

- [#1254](https://github.com/iray-tno/hozo/pull/1254) [`9499425`](https://github.com/iray-tno/hozo/commit/94994254d4cc7efce6fa611ea22c1b03ada99118) Thanks [@iray-tno](https://github.com/iray-tno)! - `Slider` takes a `railClassName` and a `railStyle`: an `aria-hidden` element along the whole track, under the fill. `@hozo/ui`'s Slider draws its rail with it, where it used the track's `::before` before. React Native has no pseudo-elements, so the Native slider showed only its fill, and that fill sat at the top of the track. The rail and fill are now centred by insets, which leaves them 8px thick, where they were 4px.

- [#1245](https://github.com/iray-tno/hozo/pull/1245) [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134) Thanks [@iray-tno](https://github.com/iray-tno)! - Add portable CodeLines and CodeBlock with application-supplied tokens, semantic line marks, hidden gutters, line numbers, wrapping, accessible scrolling and copy feedback. Supply Native clipboard access through CodeClipboardProvider. Pure model, Shiki connection and fence metadata helpers have independent subpaths; no highlighter or diff runtime is included.
  
  Del now renders a semantic `<del>` on Web instead of `<s>`. Strikethrough retains `<s>`; Ins adds `<ins>` with underline on Native.

### Patch Changes

- [#1353](https://github.com/iray-tno/hozo/pull/1353) [`e90b243`](https://github.com/iray-tno/hozo/commit/e90b2430e542706bff0c8c5001d94d1180b7d8a2) Thanks [@iray-tno](https://github.com/iray-tno)! - `BottomSheet` takes a `handleBarClassName` (and `handleBarStyle` on Native) for the bar drawn inside its handle, and renders that bar only when the prop is given. `@hozo/ui` used to draw its grabber with `before:` on the handle, which React Native has no host for, so a Native sheet showed an empty 24px band. It now draws the grabber through this slot, and it shows on both platforms.

- [#1281](https://github.com/iray-tno/hozo/pull/1281) [`6dd5256`](https://github.com/iray-tno/hozo/commit/6dd525626b8535772381dfb7c28dac665a063a16) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep CodeBlock's copy status regions mounted before updating their messages so NVDA can announce completion. Alternate the regions for repeated copies of the same text, and retire feedback when content or clipboard connections change.

- [#1256](https://github.com/iray-tno/hozo/pull/1256) [`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6) Thanks [@iray-tno](https://github.com/iray-tno)! - Share BottomSheet drag capture, frame coalescing and cancellation through useDrag1D on Web and Native. Settle from the final release position and velocity, restore the starting detent on cancellation, and discard pending movement when closing or unmounting. Keep handle taps and keyboard activation separate from the click generated after a drag.
  
  Expose drag velocity details, an optional geometry validation callback and a Native movement threshold without changing existing delta-only callbacks.

- [#1396](https://github.com/iray-tno/hozo/pull/1396) [`d674538`](https://github.com/iray-tno/hozo/commit/d674538468608c9aa128494f983bf022722c4337) Thanks [@iray-tno](https://github.com/iray-tno)! - A Native `CodeBlock` or `CodeLines` no longer redraws the lines an update left alone: a line passed again as the same object keeps its row. Changing one line of a 1000-line block re-rendered every mounted line before.

- [#1375](https://github.com/iray-tno/hozo/pull/1375) [`38ac1a9`](https://github.com/iray-tno/hozo/commit/38ac1a9521cb83e714471d76885925aa9bd6ade8) Thanks [@iray-tno](https://github.com/iray-tno)! - `CodeBlock` takes `maxHeight`: longer content scrolls inside the block. On React Native only the lines near the visible ones are mounted ([#1289](https://github.com/iray-tno/hozo/issues/1289)), and the widest line is drawn once, at no height, so a block that scrolls sideways is still as wide as its widest line. The Web keeps every line in the page.

- [#1419](https://github.com/iray-tno/hozo/pull/1419) [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35) Thanks [@iray-tno](https://github.com/iray-tno)! - A windowed Native `CodeBlock`'s accessible name now gives its length, for example "Code, 4000 lines", from the new `hozo.code.lines` message.

- [#1384](https://github.com/iray-tno/hozo/pull/1384) [`1b54676`](https://github.com/iray-tno/hozo/commit/1b54676fbc476f848d2e834a9443fde0bf888ce9) Thanks [@iray-tno](https://github.com/iray-tno)! - A windowed `CodeBlock` now windows on the Web too: only the lines near the visible ones are mounted, the rest are held as space, and an unwrapped block keeps its scrolling width with a hidden copy of the widest line. The lines stay one `<pre><code>`.

- [#1411](https://github.com/iray-tno/hozo/pull/1411) [`301e475`](https://github.com/iray-tno/hozo/commit/301e475d88e4628517a9b4fb2b2f0a245af62144) Thanks [@iray-tno](https://github.com/iray-tno)! - A windowed Web `CodeBlock` can be read to its last line by a screen reader: the whole text is kept as hidden plain lines with their mark prefixes, and the drawn rows are hidden from reading.

- [#1384](https://github.com/iray-tno/hozo/pull/1384) [`2c37b3c`](https://github.com/iray-tno/hozo/commit/2c37b3cccc43c7671c61c5f46b81e60fc5ba82a2) Thanks [@iray-tno](https://github.com/iray-tno)! - `CodeBlock` takes `windowing: 'auto' | 'on' | 'off'`. With `maxHeight`, `'auto'` (the default) now windows only past 100 lines, and a shorter block scrolls with every line mounted.

- [#1399](https://github.com/iray-tno/hozo/pull/1399) [`3fb505a`](https://github.com/iray-tno/hozo/commit/3fb505a3ce6a7793eef0037ec27d72edea0abf27) Thanks [@iray-tno](https://github.com/iray-tno)! - A Web `CodeBlock` or `CodeLines` no longer redraws the lines an update left alone, as on Native: a line passed again as the same object keeps its row.

- [#1461](https://github.com/iray-tno/hozo/pull/1461) [`205b7a6`](https://github.com/iray-tno/hozo/commit/205b7a66a93fdfe3df702c4cd326abb3a4a0a9a4) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep ColorPicker slider markers visible with value-dependent light/dark outlines and a contrasting outer edge. Add a shared thumb-look callback without moving slider focus ownership.

- [#1480](https://github.com/iray-tno/hozo/pull/1480) [`82c2472`](https://github.com/iray-tno/hozo/commit/82c24723090e6f1b4c29f60017d8d1d10a639b62) Thanks [@iray-tno](https://github.com/iray-tno)! - Center ColorPicker slider thumbs with logical inline-start margins (`-ms-3`) instead of a physical `-translate-x-1/2`, and reverse ColorPicker track gradients (`to left`) and preset swatch arrow navigation under RTL on Web and React Native.

- [#1338](https://github.com/iray-tno/hozo/pull/1338) [`97b956c`](https://github.com/iray-tno/hozo/commit/97b956c9ee6ef1bd0721bc09923c1bc9102b14f7) Thanks [@iray-tno](https://github.com/iray-tno)! - `Menu` and `Combobox` take `defaultOpen`, on Web and Native, as `Popover` and `Tooltip` already did: the menu opens with its first enabled item active, the combobox with its list showing and nothing active.
  
  `@hozo/ui`'s `CommandPalette` draws a focus ring on its field, inset so the panel does not clip it, and its shortcut hints are `text-hozo-text-muted`: on the active row, `text-hozo-text-subtle` was 4.26:1 in light.

- [#1298](https://github.com/iray-tno/hozo/pull/1298) [`e3730c7`](https://github.com/iray-tno/hozo/commit/e3730c735239b78d713e275429a568f047653a49) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Avatar` no longer clips its status dot. The avatar clipped everything inside it to its own corners, so a dot on a round avatar's edge was cut to a sliver. The picture now takes the avatar's corners itself, and the avatar does not clip. `@hozo/ui`'s Avatar rounds its picture on the Web too, which did not clip either.

- [#1352](https://github.com/iray-tno/hozo/pull/1352) [`c49b78b`](https://github.com/iray-tno/hozo/commit/c49b78b8daa63e0fdc2a44f6d83461960f71bf27) Thanks [@iray-tno](https://github.com/iray-tno)! - The Native `BottomSheet` comes up from the bottom edge over a scrim. Before, it was drawn at the top of the screen with no visible scrim. React Native drops `fixed`, so the pattern's root now fills its `Modal`. `@hozo/ui`'s root class also names `flex-row`, because `items-end` means the bottom edge only in a row.

- [#1253](https://github.com/iray-tno/hozo/pull/1253) [`381b826`](https://github.com/iray-tno/hozo/commit/381b826b09abefbc36c17ceb812ad13d528d818b) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `ColorPicker`'s sliders now paint their tracks: the hue spectrum, and the saturation, lightness and alpha ramps the Web half draws. Before, the tracks were left plain and the thumb was white on a white surface, so the sliders could not be seen.

- [#1320](https://github.com/iray-tno/hozo/pull/1320) [`4b50482`](https://github.com/iray-tno/hozo/commit/4b50482e7ce1085970cda578e17fe4deeffa7234) Thanks [@iray-tno](https://github.com/iray-tno)! - `backdrop:backdrop-blur-*` on a `Dialog` compiles for React Native and blurs behind the panel through the app's backdrop-filter adapter (`configureHozoBackdropFilter`). With no adapter the blur is left out and the scrim keeps its colour. `@hozo/ui`'s Dialog now blurs the page a little (`backdrop-blur-xs`) on both platforms.

- [#1303](https://github.com/iray-tno/hozo/pull/1303) [`79b0319`](https://github.com/iray-tno/hozo/commit/79b0319e7159d58d4cd15f997d6c1e88e16d6d4a) Thanks [@iray-tno](https://github.com/iray-tno)! - `Accordion` and `NativeSelect` show their chevrons on React Native. `@hozo/patterns`' `Accordion` takes an `indicator` callback, given each header's `expanded` and `disabled`, which draws a hidden node after the header, the same slot `Checkbox`, `Switch` and `RadioGroup` have. `@hozo/form`'s `NativeSelect` takes `indicatorClassName` for a hidden node after the value on React Native; the Web `<select>` draws its own. `@hozo/ui` uses both instead of an `::after` chevron, which React Native cannot draw.

- [#1361](https://github.com/iray-tno/hozo/pull/1361) [`262aca9`](https://github.com/iray-tno/hozo/commit/262aca978ebe1c79c61bac914b01f50e5768c0bc) Thanks [@iray-tno](https://github.com/iray-tno)! - A right-hand `Drawer` on React Native opens at the right edge and fills the height of the screen. It opened on the left, because a Native flex box is a column and `justify-end` moved the panel down instead of across. The Native `Drawer` root now fills its `Modal`, as the Web's `fixed inset-0` layer does.

- [#1353](https://github.com/iray-tno/hozo/pull/1353) [`d6beff8`](https://github.com/iray-tno/hozo/commit/d6beff866c9b57a9d7bcf12bf7ab16622dcde78c) Thanks [@iray-tno](https://github.com/iray-tno)! - The Native `Drawer` and `BottomSheet` clear the safe area of the edges they reach. The Drawer clears the status bar and notch at the top and the home indicator at the bottom; the BottomSheet clears the bottom. The inset is added to the panel's own padding, and it is zero in an app without a `<SafeAreaProvider>`.

- [#1348](https://github.com/iray-tno/hozo/pull/1348) [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707) Thanks [@iray-tno](https://github.com/iray-tno)! - The Native `Menu` sheet clears the home indicator and the Android gesture handle: it adds the bottom inset an app's `<SafeAreaProvider>` reports below its own padding, and nothing in an app without one. `@hozo/engine` gains `useHozoProvidedSafeArea()` for that, which reads zeros instead of throwing when the provider or `react-native-safe-area-context` is missing, and the missing-package warning for a safe-area class now fires when such a class first renders rather than whenever the Native entry loads.

- [#1365](https://github.com/iray-tno/hozo/pull/1365) [`272063f`](https://github.com/iray-tno/hozo/commit/272063f6f13901c9b919e987b496f6cf7d7c1952) Thanks [@iray-tno](https://github.com/iray-tno)! - The Native `Drawer`, `BottomSheet` and `Menu` keep clear of a landscape notch or camera cut-out on the left or right. A `Drawer` pads the edge it is against. A `BottomSheet`'s root keeps the sheet off both side insets, and the scrim still covers them. A `Menu` pads both sides of its full-width box.

- [#1252](https://github.com/iray-tno/hozo/pull/1252) [`701eb1f`](https://github.com/iray-tno/hozo/commit/701eb1fdd1abce723bad1f8d8faad98b3fc6dcd5) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Accordion` and `Tabs` now draw a panel whose `content` is a string. The string sat bare in a `View`, so the panel came out empty. It is now wrapped in a `Text` that carries the panel's text classes.

- [#1302](https://github.com/iray-tno/hozo/pull/1302) [`eb31fc7`](https://github.com/iray-tno/hozo/commit/eb31fc745fb581ee06db50e10db3b0aa60518870) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a `Stepper` step's description sits beside its label, as on the Web, instead of under it. The label and description were in a column of their own; they are now the step row's children, so its gap separates them, and each can shrink so a narrow screen wraps their words.

- [#1306](https://github.com/iray-tno/hozo/pull/1306) [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a string given to `Dialog`, `Drawer`, `BottomSheet` or `Popover` as children, to `Tooltip` as `content`, to `Avatar` as `fallback` or to `Combobox` as `emptyMessage` is drawn inside a `Text`, with the box's text classes. It sat bare in a `View`, which React Native rejects. `hozoTextChildren` takes an optional text style for this.

- [#1388](https://github.com/iray-tno/hozo/pull/1388) [`4b50034`](https://github.com/iray-tno/hozo/commit/4b500340d7b3ec96066a6a37c8c23d326a9f73ef) Thanks [@iray-tno](https://github.com/iray-tno)! - Allow clicks and taps on OTP cells to focus the single input, including when a cell already displays a digit or masked character.

- [#1039](https://github.com/iray-tno/hozo/pull/1039) [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb) Thanks [@iray-tno](https://github.com/iray-tno)! - A Text nested in `@hozo/ui`'s `Checkbox` or `Switch` label now takes their `hover:`, `active:` and `focus-visible:` text classes on Native. `@hozo/patterns`' pressable provides its state through `HozoInteractionContext`, now in `@hozo/behaviors/pressable-interaction` and shared with `@hozo/primitives`, so the `HozoText` a caller's Text compiles to reads it.

- [#1649](https://github.com/iray-tno/hozo/pull/1649) [`95f90cd`](https://github.com/iray-tno/hozo/commit/95f90cd2b12e90929e0a1e58c0e3e0220557f9a0) Thanks [@iray-tno](https://github.com/iray-tno)! - The `@hozo/ui` Splitter and ResizablePane handle is now the 1px dividing line itself, and its focus ring, hover colour and drag colour are drawn on that line. Before, they filled an 8px box beside the line, which made the focus ring look off-centre. On Web the handle can be grabbed 4px either side of the line, including over a positioned surface next to the pane. The pattern now positions the handle and the ResizablePane wrapper with an inline `zIndex: 1`, which an explicit `style`/`handleStyle` can override.

- [#1262](https://github.com/iray-tno/hozo/pull/1262) [`6901bd2`](https://github.com/iray-tno/hozo/commit/6901bd2ed536d9482b3cb273cae9059a803b14b4) Thanks [@iray-tno](https://github.com/iray-tno)! - Share Slider drag capture, frame coalescing and cancellation through useDrag1D on Web and Native. Keep track presses immediate and apply the final release position before committing, including controlled sliders and ColorPicker. Cancel queued movement when disabling or unmounting, preserve onValueCancel without committing, and focus the Web thumb when pressing its track.

- [#1142](https://github.com/iray-tno/hozo/pull/1142) [`98c1e65`](https://github.com/iray-tno/hozo/commit/98c1e65e578b885bd8184dd2eee1617b6d01cfbc) Thanks [@iray-tno](https://github.com/iray-tno)! - `Tooltip` on the Web renders in the top layer, so a fixed or positioned neighbour such as a sidebar no longer paints over it. `className` and `style` now apply to a box inside the positioner, around the `role="tooltip"` label, because the top-layer positioner resets its own background and padding.

- [#1145](https://github.com/iray-tno/hozo/pull/1145) [`bc65476`](https://github.com/iray-tno/hozo/commit/bc654769284e1429e00028d8b6176cbdafab59c8) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Tree` branch can be opened and closed with a pointer. By default a press on a branch row now selects it and opens or closes it, on both platforms. Before this, the Web half only selected and the Native half only toggled.
  
  `toggleOn="marker"` makes only the marker open and close, for a `+` box or for a tree whose branches are things to choose. On React Native the row then offers expand and collapse as accessibility actions. `renderRow` receives a `toggle` for a marker it draws itself. `@hozo/ui`'s `Tree`, whose marker is a chevron, keeps the row behaviour.
- Updated dependencies [[`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6), [`d674538`](https://github.com/iray-tno/hozo/commit/d674538468608c9aa128494f983bf022722c4337), [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35), [`7ad0aaa`](https://github.com/iray-tno/hozo/commit/7ad0aaa1ea5db43cb04d4cb4f471e738265f4f1e), [`1b54676`](https://github.com/iray-tno/hozo/commit/1b54676fbc476f848d2e834a9443fde0bf888ce9), [`301e475`](https://github.com/iray-tno/hozo/commit/301e475d88e4628517a9b4fb2b2f0a245af62144), [`3fb505a`](https://github.com/iray-tno/hozo/commit/3fb505a3ce6a7793eef0037ec27d72edea0abf27), [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1), [`fac2f53`](https://github.com/iray-tno/hozo/commit/fac2f53a7636c7373cf22c4d49fcf5a137bb08ec), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`e4734c8`](https://github.com/iray-tno/hozo/commit/e4734c832c6469edc4ba88a7e09209b2b2ccd29b), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`d5a1a1e`](https://github.com/iray-tno/hozo/commit/d5a1a1ee6a55dd50c6c2f91289a11a8665dd9d74), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950), [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb), [`c4696a4`](https://github.com/iray-tno/hozo/commit/c4696a4660ceb546fc9e29bc18d1fe73979681e5), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`c9a3b4d`](https://github.com/iray-tno/hozo/commit/c9a3b4d61541024c66165c91a4b7e2a75c9a203c), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b), [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134)]:
  - @hozo/behaviors@0.4.0
  - @hozo/typography@0.4.0
  - @hozo/engine@0.4.0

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

- [#811](https://github.com/iray-tno/hozo/pull/811) [`ace032d`](https://github.com/iray-tno/hozo/commit/ace032d26b7e9e50aecf058cd222f7b362a3f225) Thanks [@iray-tno](https://github.com/iray-tno)! - `Drawer`'s `side` now also takes `'start'` and `'end'`, which follow the reading direction. The direction comes from `HozoI18nProvider`'s `dir`, or else from the document's direction on the Web and `I18nManager.isRTL` on React Native. A navigation drawer written `side="start"` therefore opens from the right in Arabic or Hebrew. `useHozoDrawerSide` is exported for a look that needs the resolved edge. The default is still `'left'`.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Resolve Native pattern class-name slots through the project's runtime class resolver. Pattern controls now share the primitive interaction engine and deliver hover, focus, focus-visible and pressed facts to their actual owners instead of reporting pressed alone.
  
  Static interaction styles are additionally wired for Chip, ColorPicker swatches, Pagination page controls and CommandPalette pointer-state item slots. Selection slots and nested controls retain their own ownership: a remove button does not inherit its row's focus, and a command item does not borrow the input's focus. Other static state slots and semantic predicates remain subject to their existing diagnostics.
  
  Styled Button receives a pressed look; Checkbox and Switch indicators are real elements on both platforms rather than Native-invisible pseudo-elements. Non-transition Native Pressables and their Text children no longer allocate animation values/listeners. Interaction ownership remains mounted when transitions are added or removed. This removes idle animation work, not every initial-mount cost or every platform delivery difference; measured list mount/update tradeoffs remain tracked separately.

- [#809](https://github.com/iray-tno/hozo/pull/809) [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `OtpInput`, for a one-time code or a PIN. It is one real input drawn as cells, so a screen reader finds one field ("Verification code, 6 characters"), and a pasted or autofilled code lands at once. It asks each platform for a one-time code: `autocomplete="one-time-code"` on the Web, `textContentType="oneTimeCode"` on iOS and `autoComplete="sms-otp"` on Android. `mask` turns it into a PIN. The active and filled cells are styled by class lists the pattern applies, so the look reaches React Native as well.

- [#797](https://github.com/iray-tno/hozo/pull/797) [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Pagination`: numbered pages with previous and next, inside a `<nav>` named "Pagination". The current page is marked with `aria-current="page"` (`selected` on Native), and the ends are disabled in place rather than removed. With `getPageHref` every page is a link, which on Native goes through the installed router. The current page and the disabled ends are styled by class lists the pattern applies (`currentItemClassName`, `disabledItemClassName`), so the same look reaches React Native, where there are no selectors.

- [#798](https://github.com/iray-tno/hozo/pull/798) [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Stepper`: where a person is in a process of several steps. Each step is read with its position and status in words ("Step 2 of 3: Profile, current"), so the status is never carried by colour alone. The current step is marked `aria-current="step"` on the Web and `selected` on Native. With `onStepPress` the steps are buttons. Each status has class lists for the step and its indicator, applied by the pattern, so the look reaches React Native as well.

### Patch Changes

- [#795](https://github.com/iray-tno/hozo/pull/795) [`8e110be`](https://github.com/iray-tno/hozo/commit/8e110be92d0ea8d435ecd1f5e7dcfb236b00b368) Thanks [@iray-tno](https://github.com/iray-tno)! - `Chip`'s `className` and `removeClassName` now style it on React Native. Before, both were ignored there. The compiler lowers `Chip` from `@hozo/core` to `HozoChip` and hands its two class lists over as `style` and `removeStyle`. On the Web they are compiled to classes as before. The Native pattern moves text styles such as `text-white` onto its label, where a `Text` can draw them.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Uncompiled View, Text and Image forward refs to their platform hosts. Container measurement preserves the host instead of replacing it, and Web View layout defaults agree between compiled output and fallback components.
  
  An uncompiled Svg now uses its accessibility label as its name, as the compiled path already did. Web controls, including generated Canvas controls and form/pattern actions, show the shared clickable cursor without giving disabled controls an active pointer.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HozoI18nProvider`, `hozoMessages`, locale/direction hooks and structural adapters for i18next and react-intl. Hozo's component labels, status descriptions and announcements can use the application's existing translation catalog, with English fallback messages. Hozo connects to an i18n library; it does not introduce a second translation engine or require one of these libraries as a dependency.

- [#802](https://github.com/iray-tno/hozo/pull/802) [`8a7c8c7`](https://github.com/iray-tno/hozo/commit/8a7c8c73dc20d025a10ae5fe472bb81dc8659ce7) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a `<meter>` now carries its amount as a percentage in `aria-valuetext`, as Native already did. Without it, NVDA read `<Meter value={0.6}>` as "progress bar, 0.6" and VoiceOver as "0.6". An author's own `aria-valuetext` still wins.
  
  A `Stepper` step's description is now separated from its status by a space a reader keeps. Before, VoiceOver read "completedEmail and password".
- Updated dependencies [[`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0), [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b), [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a), [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f), [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92)]:
  - @hozo/behaviors@0.3.0
  - @hozo/engine@0.3.0

## 0.2.0

- Add Checkbox, Switch, Slider, Accordion, Popover, BottomSheet and Drawer, with shared Web/Native interaction contracts and public associated types.
- Retain Popover, BottomSheet and Drawer panels during exit transitions; share the Presence/focus infrastructure rather than duplicating it.
- Improve Native Dialog opener-focus requests and expand browser/real-reader verification. Android TalkBack restoration is not universally guaranteed; see the optional native-module guide.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/behaviors@0.2.0
