# @hozo/behaviors

## 0.14.0

## 0.13.0

### Minor Changes

- [#3320](https://github.com/iray-tno/hozo/pull/3320) [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d) Thanks [@iray-tno](https://github.com/iray-tno)! - Android: with a hardware keyboard, Alt+Up and Alt+Down move the focused row of a vertical `SortableList`, and Up and Down change a focused `Slider`. React Native does not pass these keys to JavaScript, so this needs the optional `@hozo/native`: call `setFocusedArrowBinder(bindFocusedArrows)` before mounting the app.

- [#3311](https://github.com/iray-tno/hozo/pull/3311) [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Combobox`'s list floats over the page instead of moving what follows it down, in an app wrapped in `PortalProvider`. It goes above the field when the keyboard leaves more room there, and follows the field as the page scrolls. Without a provider, and while a screen reader is on, it stays under the field as before. `Dialog`, `BottomSheet` and `Drawer` now hold a provider of their own; your own `Modal`, or a screen presented as a modal, needs one inside it. On the Web `PortalProvider`'s `container` is now optional, so one root can be written for both, and the Expo template has the provider in place.

- [#3309](https://github.com/iray-tno/hozo/pull/3309) [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` opens when its field is touched on React Native, with every option in the list. It opened only once something had been typed, because the other way to open it is an arrow key. When nothing matches, both platforms now say "No results" instead of drawing an empty box; `emptyMessage` still replaces it, and the pattern takes `emptyClassName`.

- [#3204](https://github.com/iray-tno/hozo/pull/3204) [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb) Thanks [@iray-tno](https://github.com/iray-tno)! - `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler` and `TraceWaterfall` take their words from `HozoI18nProvider`, and `hozoMessages` has the keys. `@hozo/core` now exports `useHozoMessage`, which resolves one of Hozo's strings, and `englishHozoMessage`, its English for code outside React.

- [#3298](https://github.com/iray-tno/hozo/pull/3298) [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e) Thanks [@iray-tno](https://github.com/iray-tno)! - **Breaking:** `useHozoMessage()` and `englishHozoMessage` take the new type `HozoBaseMessageKey`. If your code keeps a key in a variable typed `HozoMessageKey` and passes it to either, type it `HozoBaseMessageKey`. Keys written in place, `hozoMessages` and the `translate` of a provider are as before.
  
  An app no longer loads the English of components it does not draw: `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler`, `TraceWaterfall` and `@hozo/a2ui` bring their own words. Metro also splits imports from `@hozo/behaviors/native`, which used to load every behaviour.

### Patch Changes

- [#3229](https://github.com/iray-tno/hozo/pull/3229) [`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e) Thanks [@iray-tno](https://github.com/iray-tno)! - The words `@hozo/a2ui` adds of its own, such as "No data", "Waiting for data" and a dialog's "Close", come from `HozoI18nProvider`. They were English whatever the language. What an agent sends is still used as it is.

- [#3227](https://github.com/iray-tno/hozo/pull/3227) [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573) Thanks [@iray-tno](https://github.com/iray-tno)! - The text of an empty `DatePicker`, `DateRangePicker` and `DateTimePicker`, and on React Native the action `ContextMenu` offers a screen reader and the hint of a `Listbox` that takes several, come from `HozoI18nProvider`. They were English whatever the language.

## 0.12.0

### Minor Changes

- [#3109](https://github.com/iray-tno/hozo/pull/3109) [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5) Thanks [@iray-tno](https://github.com/iray-tno)! - Export `useReducedMotion()` publicly from `@hozo/behaviors` (`.` and `./native`) and `@hozo/core`, returning `true` during SSR and until the platform preference resolves on Web (`matchMedia`) and React Native (`AccessibilityInfo`). Migrate `@hozo/charts`, the landing 3D studies, and the Native showcase to share this hook.

## 0.11.0

### Patch Changes

- [#2934](https://github.com/iray-tno/hozo/pull/2934) [`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `AlertDialog`, a question that needs an answer before anything else, such as confirming a delete. `title` and `description` are required and become its accessible name and description. On the Web its role is `alertdialog` and focus starts on the safe button. Escape and Android's Back decline, and a press on the scrim does nothing. When `onConfirm` returns a promise, both buttons are disabled until it settles. The safe button's default word is the `hozo.alertDialog.cancel` message.

- [#3006](https://github.com/iray-tno/hozo/pull/3006) [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c) Thanks [@iray-tno](https://github.com/iray-tno)! - `Alert` takes a `title`, an `action` and an `onDismiss`, which draws a dismiss button named after the alert. What is announced is the title and the message, not the buttons. An alert with none of the three renders as before.

- [#2840](https://github.com/iray-tno/hozo/pull/2840) [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11) Thanks [@iray-tno](https://github.com/iray-tno)! - Escape ICU syntax characters (`'`, `{`, `}`, `#`) in pre-interpolated fallback strings passed to `fromReactIntl`, and export `toI18nextMessages()` so i18next projects can seed catalogues directly from `hozoMessages`.

- [#3007](https://github.com/iray-tno/hozo/pull/3007) [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` takes `multiple`: the list stays open after a choice, what is chosen is listed before the field with a remove button each, and Backspace in an empty field removes the last. `value` and `onValueChange` then hold an array, as `Listbox`'s do. A `Combobox` without it renders as before.

- [#2940](https://github.com/iray-tno/hozo/pull/2940) [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add opt-in `HozoNativeControlsProvider` and `useHozoNativeControls` seam in `@hozo/behaviors` and wire it into the React Native halves of `Switch`, `Slider`, `BottomSheet`, `Menu`, `DatePicker`, and `NativeSelect` so applications can plug in platform-native controls (such as `@expo/ui` SwiftUI / Jetpack Compose adapters) with automatic fallback to Hozo's built-in accessible controls and zero changes to Web or default Native output.

- [#2945](https://github.com/iray-tno/hozo/pull/2945) [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `PasswordInput`, a password field with a button that shows what was typed, and `SearchInput`, a search field with a clear button. The password is hidden again when its form is submitted. Escape clears a search, and Enter calls `onSearch`, but not the Enter an IME takes. The built-in words are in `hozoMessages`. `Button` now keeps `onMouseDown` on the Web.

- [#2844](https://github.com/iray-tno/hozo/pull/2844) [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5) Thanks [@iray-tno](https://github.com/iray-tno)! - Add windowed vertical `SortableList` support via `rowHeight` and `overscan` props (and O(1) window geometry helpers in `@hozo/behaviors`), keeping mounted DOM and React Native views bounded while pinning the active row across auto-scroll, keyboard moves, and screen-reader actions.

- [#3012](https://github.com/iray-tno/hozo/pull/3012) [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b) Thanks [@iray-tno](https://github.com/iray-tno)! - `Table` can sort and choose rows. `TableSortHead` is a header that is a button, with `aria-sort` on the Web and the direction in its name on React Native. `useRowSelection` holds which rows are chosen, for the checkboxes `TableSelectHead` and `TableSelectCell` draw. The application puts its own rows in order. A table that uses none of them renders as before.

## 0.10.1

## 0.10.0

## 0.9.0

## 0.8.0

### Minor Changes

- [#2738](https://github.com/iray-tno/hozo/pull/2738) [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba) Thanks [@iray-tno](https://github.com/iray-tno)! - On Web, dragging a `SortableList` row near the edge of the box it scrolls in,
  or of the window, scrolls it, so a row can reach any position in a list longer
  than what is visible. It scrolls faster the nearer the pointer is to the edge
  and stops where the list ends. A row also stays under the pointer when the list
  is scrolled with the wheel during a drag. `@hozo/behaviors` exports the speed
  as `sortableScrollSpeed`.

- [#2752](https://github.com/iray-tno/hozo/pull/2752) [`7ec236a`](https://github.com/iray-tno/hozo/commit/7ec236a71f8e6255287ada27b656c3bc5690b42b) Thanks [@iray-tno](https://github.com/iray-tno)! - The sortable model takes a `layout` of `'vertical'`, `'horizontal'` or
  `'grid'`: where a row dragged in two directions lands, how the others make
  room, and what the arrow keys do, in either writing direction. `useDrag1D`
  reports movement across its axis when given `reportCross`.

- [#2759](https://github.com/iray-tno/hozo/pull/2759) [`cd260f5`](https://github.com/iray-tno/hozo/commit/cd260f53623d6f05c6ba4cf719fc6726e38d7dd9) Thanks [@iray-tno](https://github.com/iray-tno)! - The sortable model covers moving a row between lists: `sortableNearestList`
  says which list a drag is over, `sortableInsertIndex` and
  `sortableInsertion` where the row goes there and how the others make room,
  and `[` and `]` take a lifted row to the list before or after.

- [#2703](https://github.com/iray-tno/hozo/pull/2703) [`4e36be3`](https://github.com/iray-tno/hozo/commit/4e36be3602f7143a5912f5a5f060f1159deb09c7) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the platform-neutral model of a sortable list (RFC 023): `sortableDropIndex` and `sortableOffsets` read measured row rectangles, `sortableKeyAction` maps a handle's keys, `sortableActions` and `sortableActionTarget` give the screen-reader moves, `sortableAnnouncement` the messages, and `moveItem` applies a reorder. The `hozo.sortable.*` messages are added to `hozoMessages`.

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

- [#2701](https://github.com/iray-tno/hozo/pull/2701) [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ErrorBoundary` and `ErrorFallback` to `@hozo/ui`. A boundary given no `fallback` now shows a fallback drawn with your theme, with "Try again", announced to screen readers; `ErrorFallback` takes another `title`, `message`, `retryLabel` or extra `actions`, and its strings translate as `hozo.errorBoundary.*`. In every package, `onError` is now also called for errors caught by boundaries inside it, so one reporter at the root sees them all, and a reporter that throws no longer breaks the fallback. The bare fallback fits the space of what it replaces instead of centring itself, uses an `<h2>`, and takes focus only when focus was lost with the content. `describeError` is exported.

- [#2661](https://github.com/iray-tno/hozo/pull/2661) [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc) Thanks [@iray-tno](https://github.com/iray-tno)! - Add toasts to `@hozo/patterns`: `ToastProvider` keeps the queue, `useToast().show(message, { tone, action, duration })` adds to it, and `ToastViewport` draws it. A toast's clock stops while it is hovered or focused or the page is hidden, and resumes with the time it had left. On React Native, a toast with an action stays while a screen reader is on, and every toast lasts at least Android's accessibility timeout. Messages are announced (a live region on the Web and Android, `announceForAccessibility` on iOS); focus never moves to a toast. New translatable messages: `hozo.toast.region` and `hozo.toast.dismiss`.

- [#2675](https://github.com/iray-tno/hozo/pull/2675) [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `NumberInput` to `@hozo/ui`: a `spinbutton` field between a step-down and a step-up button, with `min`, `max` and `step`, a `null` value for an empty field, and typed text that is read, kept in bounds and rounded only when it is committed. New translatable messages: `hozo.numberInput.decrease` and `hozo.numberInput.increase`.

- [#2661](https://github.com/iray-tno/hozo/pull/2661) [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Progress` and `Spinner` to `@hozo/ui`. `Progress` is a named progress bar drawn from views on Web and React Native, read as a whole percentage, or busy with no value when the amount is unknown. `Spinner` is a turning ring named "Loading" (translatable as the new `hozo.spinner.label`), still under reduced motion, and silent when `decorative`.

## 0.7.0

## 0.6.0

## 0.5.1

### Patch Changes

- [#2259](https://github.com/iray-tno/hozo/pull/2259) [`cf3f4f0`](https://github.com/iray-tno/hozo/commit/cf3f4f0ab1dea633d5709a4a8efd2361de69c7d3) Thanks [@iray-tno](https://github.com/iray-tno)! - `FocusScope` no longer pulls focus back to the opener when focus has already left for another element. Tab out of a non-modal `Popover` now goes on to the next control instead of landing back on the trigger. Escape, and an outside press that leaves focus on nothing, still return focus to the opener.

- [#2259](https://github.com/iray-tno/hozo/pull/2259) [`e908356`](https://github.com/iray-tno/hozo/commit/e908356bcdacc1810533237abaf9bf061bd1223d) Thanks [@iray-tno](https://github.com/iray-tno)! - Setting `disabled` on an open `Tooltip` (through `useHoverTrigger`) now closes it and keeps it closed, including a controlled `open`, and `onOpenChange(false)` is called. Before, `disabled` froze an open tooltip on screen, for example over the popup its trigger had just opened. Enabling it again does not bring the old tooltip back.

## 0.5.0

### Patch Changes

- [#1728](https://github.com/iray-tno/hozo/pull/1728) [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d) Thanks [@iray-tno](https://github.com/iray-tno)! - A mouse press on a `Splitter` or `ResizablePane` handle, a `BottomSheet` drag handle or a `Slider` no longer leaves it `:focus-visible` in Chromium. It is still focused, so the arrow keys work straight after a drag, but a keyboard focus ring no longer stays lit after every mouse drag.

## 0.4.0

### Minor Changes

- [#1243](https://github.com/iray-tno/hozo/pull/1243) [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a portable one-axis drag behavior, Splitter and ResizablePane. Panes resize with captured pointer drags, Web keyboard commands and Native accessibility actions, support logical sides and collapse/restore, and expose change/commit callbacks for application-owned persistence.

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

- [#1245](https://github.com/iray-tno/hozo/pull/1245) [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134) Thanks [@iray-tno](https://github.com/iray-tno)! - Add portable CodeLines and CodeBlock with application-supplied tokens, semantic line marks, hidden gutters, line numbers, wrapping, accessible scrolling and copy feedback. Supply Native clipboard access through CodeClipboardProvider. Pure model, Shiki connection and fence metadata helpers have independent subpaths; no highlighter or diff runtime is included.
  
  Del now renders a semantic `<del>` on Web instead of `<s>`. Strikethrough retains `<s>`; Ins adds `<ins>` with underline on Native.

### Patch Changes

- [#1256](https://github.com/iray-tno/hozo/pull/1256) [`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6) Thanks [@iray-tno](https://github.com/iray-tno)! - Share BottomSheet drag capture, frame coalescing and cancellation through useDrag1D on Web and Native. Settle from the final release position and velocity, restore the starting detent on cancellation, and discard pending movement when closing or unmounting. Keep handle taps and keyboard activation separate from the click generated after a drag.
  
  Expose drag velocity details, an optional geometry validation callback and a Native movement threshold without changing existing delta-only callbacks.

- [#1419](https://github.com/iray-tno/hozo/pull/1419) [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35) Thanks [@iray-tno](https://github.com/iray-tno)! - A windowed Native `CodeBlock`'s accessible name now gives its length, for example "Code, 4000 lines", from the new `hozo.code.lines` message.

- [#1343](https://github.com/iray-tno/hozo/pull/1343) [`e4734c8`](https://github.com/iray-tno/hozo/commit/e4734c832c6469edc4ba88a7e09209b2b2ccd29b) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `FloatingPositioner` flips and shifts its panel against the real window size instead of a fixed 400×800, and positions it again when the window changes.

- [#1336](https://github.com/iray-tno/hozo/pull/1336) [`d5a1a1e`](https://github.com/iray-tno/hozo/commit/d5a1a1ee6a55dd50c6c2f91289a11a8665dd9d74) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `FloatingPositioner` places its panel against the parent it is laid out in, not the window. Without a `PortalProvider` a Popover rendered inside its own wrapper and opened that wrapper's offset away from its trigger.

- [#1306](https://github.com/iray-tno/hozo/pull/1306) [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a string given to `Dialog`, `Drawer`, `BottomSheet` or `Popover` as children, to `Tooltip` as `content`, to `Avatar` as `fallback` or to `Combobox` as `emptyMessage` is drawn inside a `Text`, with the box's text classes. It sat bare in a `View`, which React Native rejects. `hozoTextChildren` takes an optional text style for this.

- [#1039](https://github.com/iray-tno/hozo/pull/1039) [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb) Thanks [@iray-tno](https://github.com/iray-tno)! - A Text nested in `@hozo/ui`'s `Checkbox` or `Switch` label now takes their `hover:`, `active:` and `focus-visible:` text classes on Native. `@hozo/patterns`' pressable provides its state through `HozoInteractionContext`, now in `@hozo/behaviors/pressable-interaction` and shared with `@hozo/primitives`, so the `HozoText` a caller's Text compiles to reads it.

- [#1473](https://github.com/iray-tno/hozo/pull/1473) [`c4696a4`](https://github.com/iray-tno/hozo/commit/c4696a4660ceb546fc9e29bc18d1fe73979681e5) Thanks [@iray-tno](https://github.com/iray-tno)! - `usePresence` on the Web ends an exit at once when the element's `transition-property` is `none`, as `motion-reduce:transition-none` makes it. It used to wait out the duration the other classes left behind, keeping a closed element mounted for that long under reduced motion.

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

- [#821](https://github.com/iray-tno/hozo/pull/821) [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `FileDropzone`. It is a button that opens the file picker, with dropping files on it as a shortcut on the Web. Every pick is sorted by `accept`, the size limits and the count, and what was added and what was refused (with each reason) is announced in one sentence. On React Native it opens the application's `pickFiles`, or `expo-document-picker` when installed. With neither, it is disabled and says no picker is available.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HozoI18nProvider`, `hozoMessages`, locale/direction hooks and structural adapters for i18next and react-intl. Hozo's component labels, status descriptions and announcements can use the application's existing translation catalog, with English fallback messages. Hozo connects to an i18n library; it does not introduce a second translation engine or require one of these libraries as a dependency.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Resolve Native pattern class-name slots through the project's runtime class resolver. Pattern controls now share the primitive interaction engine and deliver hover, focus, focus-visible and pressed facts to their actual owners instead of reporting pressed alone.
  
  Static interaction styles are additionally wired for Chip, ColorPicker swatches, Pagination page controls and CommandPalette pointer-state item slots. Selection slots and nested controls retain their own ownership: a remove button does not inherit its row's focus, and a command item does not borrow the input's focus. Other static state slots and semantic predicates remain subject to their existing diagnostics.
  
  Styled Button receives a pressed look; Checkbox and Switch indicators are real elements on both platforms rather than Native-invisible pseudo-elements. Non-transition Native Pressables and their Text children no longer allocate animation values/listeners. Interaction ownership remains mounted when transitions are added or removed. This removes idle animation work, not every initial-mount cost or every platform delivery difference; measured list mount/update tradeoffs remain tracked separately.

- [#809](https://github.com/iray-tno/hozo/pull/809) [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `OtpInput`, for a one-time code or a PIN. It is one real input drawn as cells, so a screen reader finds one field ("Verification code, 6 characters"), and a pasted or autofilled code lands at once. It asks each platform for a one-time code: `autocomplete="one-time-code"` on the Web, `textContentType="oneTimeCode"` on iOS and `autoComplete="sms-otp"` on Android. `mask` turns it into a PIN. The active and filled cells are styled by class lists the pattern applies, so the look reaches React Native as well.

- [#797](https://github.com/iray-tno/hozo/pull/797) [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Pagination`: numbered pages with previous and next, inside a `<nav>` named "Pagination". The current page is marked with `aria-current="page"` (`selected` on Native), and the ends are disabled in place rather than removed. With `getPageHref` every page is a link, which on Native goes through the installed router. The current page and the disabled ends are styled by class lists the pattern applies (`currentItemClassName`, `disabledItemClassName`), so the same look reaches React Native, where there are no selectors.

- [#798](https://github.com/iray-tno/hozo/pull/798) [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Stepper`: where a person is in a process of several steps. Each step is read with its position and status in words ("Step 2 of 3: Profile, current"), so the status is never carried by colour alone. The current step is marked `aria-current="step"` on the Web and `selected` on Native. With `onStepPress` the steps are buttons. Each status has class lists for the step and its indicator, applied by the pattern, so the look reaches React Native as well.

## 0.2.0

- Add headless `usePresence` with `PresenceBinding` / `PresenceState` for shared exit lifecycles.
- Let FocusScope place its first focus into a panel mounted after the scope.
- Support application injection of the optional Android accessibility-focus mover; keep absence of the native module a supported fallback.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.
