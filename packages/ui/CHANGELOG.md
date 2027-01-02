# @hozo/ui

## 0.14.0

### Minor Changes

- [#3332](https://github.com/iray-tno/hozo/pull/3332) [`ef466a6`](https://github.com/iray-tno/hozo/commit/ef466a6cbbc7036b6951935af4ae92c8444cce86) Thanks [@iray-tno](https://github.com/iray-tno)! - **Breaking:** on React Native, `@hozo/ui` now needs `react-native-svg` 15.9.0 or newer. Install it with `npx expo install react-native-svg`, or your package manager and `npx pod-install`, and rebuild the app. Without it Metro cannot resolve `react-native-svg`. The Web needs nothing new.
  
  `Button` takes an `icon`, with `iconPosition` (`start`, `end` or `top`) and `shape="pill"`: `<Button icon={Save}>Save</Button>`, where `Save` is from `lucide` or any data of that shape, or an element. It sets the icon's size and spacing and hides it from screen readers. `IconButton` is new: a button that is only an icon, in `Button`'s tones and heights, square or round, whose `accessibilityLabel` is required.
  
  On React Native, an `Icon` with no `color` has the text colour of the Hozo button or `View` around it, as on the Web. It was black.
  
  A `neutral` `Button` is as tall as the others, 44px or 36px. Its border made it 2px taller.

### Patch Changes

- [#3330](https://github.com/iray-tno/hozo/pull/3330) [`a36d2d0`](https://github.com/iray-tno/hozo/commit/a36d2d00189ca0f16eed165b93de977cdba32c87) Thanks [@iray-tno](https://github.com/iray-tno)! - The remove button of a `Chip`, and of an option chosen in a multiple `Combobox`, sits in the centre of the pill's round end, where it was 8px too far in. Its cross is drawn now, so it is in the middle with every font, and the label has 4px more room at a round end. In a `Chip` that a column stretches, the button is at the end rather than beside the label. The `Combobox` of `@hozo/patterns` takes a `removeIcon`.
- Updated dependencies [[`ef466a6`](https://github.com/iray-tno/hozo/commit/ef466a6cbbc7036b6951935af4ae92c8444cce86), [`a36d2d0`](https://github.com/iray-tno/hozo/commit/a36d2d00189ca0f16eed165b93de977cdba32c87)]:
  - @hozo/svg@0.14.0
  - @hozo/patterns@0.14.0
  - @hozo/core@0.14.0
  - @hozo/form@0.14.0
  - @hozo/primitives@0.14.0
  - @hozo/typography@0.14.0

## 0.13.0

### Minor Changes

- [#3179](https://github.com/iray-tno/hozo/pull/3179) [`5abf2c7`](https://github.com/iray-tno/hozo/commit/5abf2c74e62d8ee03f34c730417674c2e7cdc694) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `CodeDiff` component and pure diff helpers (`parseUnifiedDiff`, `diffTextLines`, `splitHunkRows`, `summarizeDiff`) for reviewable unified and split diffs on Web and React Native.

- [#3181](https://github.com/iray-tno/hozo/pull/3181) [`ff9e44d`](https://github.com/iray-tno/hozo/commit/ff9e44df896c3ab0782bf4f433c64d594e18b7a6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `DataGrid` editable data grid component and pure grid state/history/TSV helpers for Web and React Native.

- [#3170](https://github.com/iray-tno/hozo/pull/3170) [`6dfd189`](https://github.com/iray-tno/hozo/commit/6dfd18982d84e8dd27a231b87aff4e1661e5617e) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: classes passed to an `Alert`, or to a component of your own that is a `View` around `{children}`, now reach every `Text` inside it. Before, the component's own text classes won: with `const Box = ({ children, className }) => <View className={cx('text-white', className)}>{children}</View>` in another file, `<Box className="text-red-500"><Text>Late</Text></Box>` was white.
  
  A `Text`'s own classes still win. Package manifests gain an optional `publishesText`, which an older compiler rejects, so update every `@hozo/*` package together. A component library that writes its own manifest needs no change; writing it again gives its callers the same fix.

- [#3182](https://github.com/iray-tno/hozo/pull/3182) [`c557ab6`](https://github.com/iray-tno/hozo/commit/c557ab687e025a59f8a73c2e8d3c98d207be0888) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ImageAnnotator` pin and region annotation component and normalized geometry helpers for Web and React Native.

- [#3311](https://github.com/iray-tno/hozo/pull/3311) [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Combobox`'s list floats over the page instead of moving what follows it down, in an app wrapped in `PortalProvider`. It goes above the field when the keyboard leaves more room there, and follows the field as the page scrolls. Without a provider, and while a screen reader is on, it stays under the field as before. `Dialog`, `BottomSheet` and `Drawer` now hold a provider of their own; your own `Modal`, or a screen presented as a modal, needs one inside it. On the Web `PortalProvider`'s `container` is now optional, so one root can be written for both, and the Expo template has the provider in place.

- [#3309](https://github.com/iray-tno/hozo/pull/3309) [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` opens when its field is touched on React Native, with every option in the list. It opened only once something had been typed, because the other way to open it is an arrow key. When nothing matches, both platforms now say "No results" instead of drawing an empty box; `emptyMessage` still replaces it, and the pattern takes `emptyClassName`.

- [#3206](https://github.com/iray-tno/hozo/pull/3206) [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e) Thanks [@iray-tno](https://github.com/iray-tno)! - An uncompiled `Pressable` on the Web keeps the `tabIndex` it is given, as a compiled one does; it was always 0. `View` takes `onFocus`, `onBlur` and `onKeyDown`, and `Checkbox` takes `ref` and `tabIndex`.

- [#3180](https://github.com/iray-tno/hozo/pull/3180) [`d28a0e4`](https://github.com/iray-tno/hozo/commit/d28a0e45c46a6cee1419227a945774fb567afe58) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `TraceWaterfall` span timeline viewer and pure layout helpers (`layoutTraceWaterfall`, `formatTraceDuration`, `traceScaleTicks`) for Web and React Native.

- [#3204](https://github.com/iray-tno/hozo/pull/3204) [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb) Thanks [@iray-tno](https://github.com/iray-tno)! - `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler` and `TraceWaterfall` take their words from `HozoI18nProvider`, and `hozoMessages` has the keys. `@hozo/core` now exports `useHozoMessage`, which resolves one of Hozo's strings, and `englishHozoMessage`, its English for code outside React.

- [#3298](https://github.com/iray-tno/hozo/pull/3298) [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e) Thanks [@iray-tno](https://github.com/iray-tno)! - **Breaking:** `useHozoMessage()` and `englishHozoMessage` take the new type `HozoBaseMessageKey`. If your code keeps a key in a variable typed `HozoMessageKey` and passes it to either, type it `HozoBaseMessageKey`. Keys written in place, `hozoMessages` and the `translate` of a provider are as before.
  
  An app no longer loads the English of components it does not draw: `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler`, `TraceWaterfall` and `@hozo/a2ui` bring their own words. Metro also splits imports from `@hozo/behaviors/native`, which used to load every behaviour.

### Patch Changes

- [#3260](https://github.com/iray-tno/hozo/pull/3260) [`c53ae47`](https://github.com/iray-tno/hozo/commit/c53ae47916de00cf9166fc8e460eda1e1137c555) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: an `Alert` whose message is several children, such as `<Alert>{error}{stale ? ' Showing previous results.' : ''}</Alert>`, shows its text. It drew an empty box, and iOS announced nothing. Text beside an element is drawn too.

- [#3293](https://github.com/iray-tno/hozo/pull/3293) [`a93034a`](https://github.com/iray-tno/hozo/commit/a93034acb3f671931f2ebe448fbf4ec051bab7ce) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, an open `DataGrid` text editor keeps the keyboard focus when a live update moves its row. Android moved it to the first field on the screen.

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

- [#3219](https://github.com/iray-tno/hozo/pull/3219) [`41056db`](https://github.com/iray-tno/hozo/commit/41056db50f3bf67482a1c863b3dc43168dc3f107) Thanks [@iray-tno](https://github.com/iray-tno)! - `Slider` takes `keyStep`: what an arrow key moves by, when a drag has to be finer than a key. It is `step` by default.

- [#3267](https://github.com/iray-tno/hozo/pull/3267) [`9c1b512`](https://github.com/iray-tno/hozo/commit/9c1b512a5b9c8d4bbd91dc3041056c35c2a8234f) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: a `Checkbox` or `Switch` whose label is several children, such as `<Checkbox>Tell {name}</Checkbox>`, or a number, shows it. The label was not drawn. A mixed `Checkbox` with such a label is named by it too.

- [#3208](https://github.com/iray-tno/hozo/pull/3208) [`d8d638d`](https://github.com/iray-tno/hozo/commit/d8d638db6c580ea56d11e098c713bcd4b8d9b4b1) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `AudioWaveform` (and pure model helpers `layoutAudioWaveform`, `bucketWaveformPeaks`, `formatWaveformTime`, `formatWaveformRange`, `normalizeTimeRange`, `sortWaveformMarkers`, `nextMarkerNumber`, `waveformScaleTicks`) for rendering precomputed amplitude peaks, seeking a playhead, selecting a time range, and managing timestamped markers across Web and React Native.

- [#3255](https://github.com/iray-tno/hozo/pull/3255) [`54a6630`](https://github.com/iray-tno/hozo/commit/54a6630c803d93f6d6e2f6862eb45fb8f690b52d) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep `DataGrid` active cell and open editor bound to stable row keys across live row inserts and reorders, and deterministically restore Web keyboard focus when a focused row is removed or the grid becomes empty without stealing focus when focus is elsewhere.

- [#3193](https://github.com/iray-tno/hozo/pull/3193) [`ea37aa8`](https://github.com/iray-tno/hozo/commit/ea37aa8d3cb9a7fe09bc22efb2ab7d7737a4bace) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ResourceScheduler` (and pure layout helpers `layoutResourceSchedule`, `computeFreeSlots`, `bookingsOverlap`, `formatScheduleTime`, `formatScheduleRange`) for displaying resource availability, stacked overlapping bookings with conflict indicators, and selectable free time slots across Web and React Native.

- [#3290](https://github.com/iray-tno/hozo/pull/3290) [`d46c931`](https://github.com/iray-tno/hozo/commit/d46c9310ee813dc3f2539d43f3ff8566035a2d16) Thanks [@iray-tno](https://github.com/iray-tno)! - Warn in development when no Hozo build compiled the package. Without a build integration the components used to draw with no styles and no message.

- [#3230](https://github.com/iray-tno/hozo/pull/3230) [`9eb80b3`](https://github.com/iray-tno/hozo/commit/9eb80b30460c5041e5ecb4d3a1256f220bb1405d) Thanks [@iray-tno](https://github.com/iray-tno)! - Restore keyboard focus when unmounting or disabling controls in `ResourceScheduler`, `TraceWaterfall`, `DataGrid`, and `NumberInput`; hide stale `Expand all` in `TraceWaterfall`; close `DataGrid` TSV paste on Escape and guard against stale editing coordinates when rows shrink.

- [#3224](https://github.com/iray-tno/hozo/pull/3224) [`115beed`](https://github.com/iray-tno/hozo/commit/115beede8974b127f8141971dd576900f136c1a0) Thanks [@iray-tno](https://github.com/iray-tno)! - Restore keyboard focus when removing items in `AudioWaveform` (marker deletion and `Clear range`) and `ImageAnnotator` (annotation deletion): focus moves to the next remaining item, or the previous item when removing the last, or the toolbar add/start button when none remain.

- [#3226](https://github.com/iray-tno/hozo/pull/3226) [`cccdd8d`](https://github.com/iray-tno/hozo/commit/cccdd8d3e10836a27eff34ef4eb1265963a8ac94) Thanks [@iray-tno](https://github.com/iray-tno)! - `CodeDiff` and `ImageAnnotator` keep their live region on the page from the start, so that a screen reader that only reads changes also reads the first message.

- [#3231](https://github.com/iray-tno/hozo/pull/3231) [`27dd043`](https://github.com/iray-tno/hozo/commit/27dd043ed76cb88ae8ff5dbaec510d29af02611d) Thanks [@iray-tno](https://github.com/iray-tno)! - A long title of `CodeDiff`, `ImageAnnotator`, `AudioWaveform`, `TraceWaterfall` and `ResourceScheduler` takes more lines on a narrow screen. A file path was cut off, and `CodeDiff`'s counts beside it could not be seen.
- Updated dependencies [[`c53ae47`](https://github.com/iray-tno/hozo/commit/c53ae47916de00cf9166fc8e460eda1e1137c555), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`6dfd189`](https://github.com/iray-tno/hozo/commit/6dfd18982d84e8dd27a231b87aff4e1661e5617e), [`b446790`](https://github.com/iray-tno/hozo/commit/b4467905f8fee4f3790dea737aa43e208a519bbb), [`f4cd399`](https://github.com/iray-tno/hozo/commit/f4cd399bc351d6ae052e469b0844dd3be65e86cc), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`f632731`](https://github.com/iray-tno/hozo/commit/f632731229af021ecea45e7eb36939c1bcbf4e1e), [`44ca636`](https://github.com/iray-tno/hozo/commit/44ca6362d2aba78c2c3415913af3d9fb413dc650), [`59248ee`](https://github.com/iray-tno/hozo/commit/59248ee3c8a932b4bf3ddfa50e2b80c756968e4c), [`d033429`](https://github.com/iray-tno/hozo/commit/d0334290bc0067d49210910825294d7cf3728e40), [`8ef2c16`](https://github.com/iray-tno/hozo/commit/8ef2c164e62d0497b2d437458b70644327400a0d), [`7ec57e2`](https://github.com/iray-tno/hozo/commit/7ec57e22442d50826250ba39cf6c2e4e00dcd551), [`aa428f2`](https://github.com/iray-tno/hozo/commit/aa428f2dfef5357319a13239d03e7ac6080b6f90), [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c), [`8e31400`](https://github.com/iray-tno/hozo/commit/8e31400e6032fe5edcf966524682b091c7438a4b), [`541db38`](https://github.com/iray-tno/hozo/commit/541db383b95b7f4bb38f40bfdf735843a38c3477), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e), [`41056db`](https://github.com/iray-tno/hozo/commit/41056db50f3bf67482a1c863b3dc43168dc3f107), [`9c1b512`](https://github.com/iray-tno/hozo/commit/9c1b512a5b9c8d4bbd91dc3041056c35c2a8234f), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/patterns@0.13.0
  - @hozo/form@0.13.0
  - @hozo/primitives@0.13.0
  - @hozo/core@0.13.0
  - @hozo/typography@0.13.0

## 0.12.0

### Patch Changes

- [#3121](https://github.com/iray-tno/hozo/pull/3121) [`e2e6f88`](https://github.com/iray-tno/hozo/commit/e2e6f885bc1b7e415315af321abacf899eb9687d) Thanks [@iray-tno](https://github.com/iray-tno)! - `Breadcrumb` uses the `linkClassName` you pass to it. It wrote its own list over yours before. On React Native, `className` works on `Breadcrumb` and `TableBody` as it does on the Web.
  
  A class you pass in `eyeDropperClassName` of `ColorPicker` beats the button's own look, whatever the class is called.

- [#3107](https://github.com/iray-tno/hozo/pull/3107) [`d791c49`](https://github.com/iray-tno/hozo/commit/d791c4934670f100d97118d7214584dd59a04b79) Thanks [@iray-tno](https://github.com/iray-tno)! - More `@hozo/ui` components let a class you pass beat their own look, whatever the class is called, on the Web and on React Native: every class prop of `Carousel`, and `className` of `AlertDialog`, `CheckboxGroup`, `RadioGroup`, `Slider`, `Tabs` and `Toaster`. `<Slider className="w-12">` changed nothing, because the component has `w-full` and Tailwind writes that later; `w-px` did work.
  
  On the Web the same now holds for your own wrapper of a built component when its classes make the element scroll (`cx('max-h-60 overflow-y-auto', className)`) or say `flex` without a direction.
  
  A class that had no effect until now can start to apply. The component's `hover:`, `disabled:` and other states still win over it.
  
  **Breaking:** a `@hozo/compiler` older than this release rejects the new `@hozo/patterns` manifest as invalid. Upgrade `@hozo/*` together.

- [#3113](https://github.com/iray-tno/hozo/pull/3113) [`1babcdf`](https://github.com/iray-tno/hozo/commit/1babcdfb2bfc52876c8f7e729d1b71b9927d4474) Thanks [@iray-tno](https://github.com/iray-tno)! - A class you pass to `InputGroup`, `PasswordInput` or `SearchInput` beats the group's own look, whatever the class is called, on the Web and on React Native. So does a border or outline colour in `thumbClassName` of `ColorPicker` on the Web. The looks for an error, for focus and for a disabled field still win over it.
  
  `InputGroup` of `@hozo/form` takes a class string besides a function of its state. The states are `disabled:`, `data-[hozo-invalid]:` and `data-[hozo-focused]:` in it, on both platforms:
  
  ```tsx
  <InputGroup className="border border-gray-400 data-[hozo-invalid]:border-red-600 data-[hozo-focused]:outline-2">
  ```
  
  **Breaking:** a `@hozo/compiler` older than this release rejects the new `@hozo/form` manifest as invalid. Upgrade `@hozo/*` together.

- [#3103](https://github.com/iray-tno/hozo/pull/3103) [`9e2a70c`](https://github.com/iray-tno/hozo/commit/9e2a70ceead9c036599d430d2305babffdeaa3ca) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a class you pass to an `@hozo/ui` component beats the component's own look in more of them, as it already did in `Button` or `Card`. `<Alert className="bg-zinc-500">` changed the background and `bg-amber-500` did nothing, because the two lists met as one string and Tailwind's order chose between them, by name. This covers `Accordion`, `Alert`, `Calendar`, `Checkbox`, `CodeBlock`, `Field`, `FileDropzone`, `ResizablePane`, `Splitter`, `Switch`, `Toolbar`, `Tooltip` and `Tree`.
  
  A class that had no effect until now can start to apply. A state such as `hover:` or `disabled:` still wins: the text of a disabled `Switch` keeps its disabled colour whatever you pass. A look the component picks in code is not such a state: `<FileDropzone className="bg-white">` stays white while files are dragged over it, and only its border shows that.
  
  The same holds for a wrapper of your own around one of those components of `@hozo/patterns` or `@hozo/form`, when it joins the lists with `cx(own, className)`, a template or ``className ? `${own} ${className}` : own``, and `own` is a string or a `const` of the same file.

- [#3123](https://github.com/iray-tno/hozo/pull/3123) [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a class you pass to a component for a state wins over the component's own look for that state, as it does on the Web. `<Button className="disabled:bg-emerald-200" disabled>` is that green now. This goes for `Button`, `Chip`, `Input`, `Pagination`, and for your own components that put a `className` beside their classes with `cx`.
  
  A class with no state in it still loses to the component's look for a state, so a disabled button keeps looking disabled.
  
  The output of this `@hozo/compiler` needs this version of `@hozo/core` or later.

- [#3126](https://github.com/iray-tno/hozo/pull/3126) [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a text class you pass to a component built on a pressable reaches its label, as it does on the Web. `<Button className="bg-amber-300 text-black">Save</Button>` draws black words now, and `text-2xl` and `font-black` work the same way. This goes for `Button`, for links, and for your own components that put a `className` on a `Pressable`.
  
  The label takes it where the text is a direct child of the pressable. A `Text` inside a `View` inside the pressable keeps the pressable's own text classes, without the ones you pass.

- [#3127](https://github.com/iray-tno/hozo/pull/3127) [`737a0ea`](https://github.com/iray-tno/hozo/commit/737a0ea9bca94b8e0f1bbebda1e399608468f8db) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, buttons that cannot be pressed look it in two more components: the previous and next buttons of `Carousel` at either end, and both buttons of `AlertDialog` while it waits for `onConfirm`. Their `disabled:` classes were in the stylesheet and never applied. A `disabled:` class that you pass to one of these, or to the handle of `SortableList`, applies now as well.

- [#3151](https://github.com/iray-tno/hozo/pull/3151) [`05b8e7a`](https://github.com/iray-tno/hozo/commit/05b8e7a77317a590daa1da658ac5793c5e3621ba) Thanks [@iray-tno](https://github.com/iray-tno)! - Package manifests now record conservative `surfaceContrast` facts derived from source (self-painted surface containers like `Dialog` and `Card`, and transparent-surface themed text components like `Switch`, `Checkbox`, and `Field`). Vite, Metro, and Next pass these manifests to the compiler so `LOW_CONTRAST_TEXT_ON_SURFACE` catches dark-mode text collisions across component boundaries on both Web and Native.

- [#3089](https://github.com/iray-tno/hozo/pull/3089) [`a412020`](https://github.com/iray-tno/hozo/commit/a412020828fe5af797138d641162e012ad0870d5) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` and `Listbox` with `multiple` type-check under TypeScript 5 and 6 as they do under 7. `<Listbox multiple options={people} value={names} onValueChange={setNames} />` was an error there, and the type had to be named: `<Listbox<string> …>`. `@hozo/patterns` exports `ListboxSingleProps` and `ListboxMultipleProps`, as it already does for `Combobox`.

- [#3085](https://github.com/iray-tno/hozo/pull/3085) [`d69b0f8`](https://github.com/iray-tno/hozo/commit/d69b0f808b22e167c4b7bbd50e9005e602715d70) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Chip` with a remove button now looks chosen when it is, and disabled when it is, on the Web and React Native. Before, both looked like any other chip. On the Web, the part with the label also has a focus ring of its own, and it reaches the edge of the chip: a click beside the label used to do nothing.
  
  For a look of your own on such a chip, `has-aria-pressed:` and `has-disabled:` now work on React Native as they do on the Web. The element with `className` is a row round the two buttons, so `aria-pressed:` and `disabled:` do not match it.

- [#3065](https://github.com/iray-tno/hozo/pull/3065) [`d9f6017`](https://github.com/iray-tno/hozo/commit/d9f6017e4fd78e25d372c49a66045a4d6d0797fc) Thanks [@iray-tno](https://github.com/iray-tno)! - In a Windows contrast theme, a shape drawn with a fill alone can now be seen. An accent or danger `Button`, `Badge`, `Avatar`, `Tooltip` and `Skeleton` have a border there, `Separator`, `Splitter`, the rule in `Markdown` and the handle of `BottomSheet` are drawn in the theme's text colour, and a `Spinner` can be seen to turn. An `Avatar`'s status is a shape as well as a colour, `FileDropzone` shows that a file is over it, and `ColorPicker` keeps the colours it offers. The ordinary look and React Native do not change.

- [#3055](https://github.com/iray-tno/hozo/pull/3055) [`7a8ef30`](https://github.com/iray-tno/hozo/commit/7a8ef30854660d79c81877a7183c663023802dee) Thanks [@iray-tno](https://github.com/iray-tno)! - In a Windows contrast theme, a control that said its state with a fill now shows it. The browser drops such fills there, so `Switch`, `Progress`, the rail of `Slider` and the dash of a partly checked `Checkbox` could not be seen, and nothing told the chosen `Radio`, tab, pressed `Chip` or active command from the others. In `SegmentedControl`, `Pagination`, `Listbox`, `Select`, `Combobox` with `multiple`, `Tree`, `Calendar`, the date pickers and `Stepper`, only bold text was left. They now use the theme's own colours for what is chosen and for what is disabled, and the current dot of `Carousel`'s picker is a larger one. The ordinary look and React Native do not change.

- [#3075](https://github.com/iray-tno/hozo/pull/3075) [`9631c57`](https://github.com/iray-tno/hozo/commit/9631c573c20a50ab06dac6f13804fb350ce936ca) Thanks [@iray-tno](https://github.com/iray-tno)! - A state has its own colours again. On the Web, `Carousel`'s dot for the slide that is shown was as grey as the others, a `danger` toast had the fill and the text colour of any other, and `FileDropzone` did not change with a file over it. `Pagination`'s current page turned white on pale grey under the pointer, so its number could not be read, and its previous and next answered the pointer with no page to go to. In `OtpInput` the last cell lost the accent colour once each cell had a character, on React Native too.

- [#3081](https://github.com/iray-tno/hozo/pull/3081) [`1c8d820`](https://github.com/iray-tno/hozo/commit/1c8d820f35180d86ea8a379fffab74e7a6d018c6) Thanks [@iray-tno](https://github.com/iray-tno)! - An item that is chosen and disabled can be read, and looks disabled, on the Web and React Native. In `SegmentedControl` and `Calendar` its words had almost the colour of the fill behind them. In `Tabs`, `Listbox`, `Tree`, `Select`, `Chip`, a `Combobox` of several and a range in `Calendar` it looked as if it could still be changed. It is now grey, with the fill, line or weight that says it is the chosen one.
  
  In `Calendar`, a chosen day of another month can be read, and the names of the weekdays have a colour of their own: they were black on a dark calendar when the page set no text colour, and always were on React Native. A disabled command in `CommandPalette` is grey, and a disabled `Chip` no longer answers the pointer.
- Updated dependencies [[`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5), [`d791c49`](https://github.com/iray-tno/hozo/commit/d791c4934670f100d97118d7214584dd59a04b79), [`1babcdf`](https://github.com/iray-tno/hozo/commit/1babcdfb2bfc52876c8f7e729d1b71b9927d4474), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af), [`737a0ea`](https://github.com/iray-tno/hozo/commit/737a0ea9bca94b8e0f1bbebda1e399608468f8db), [`9a00ae2`](https://github.com/iray-tno/hozo/commit/9a00ae2bc2732b10c61b6f40bf0cf2910363d125), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`a412020`](https://github.com/iray-tno/hozo/commit/a412020828fe5af797138d641162e012ad0870d5), [`ed0d66c`](https://github.com/iray-tno/hozo/commit/ed0d66cf13d74b914fb3d751ecf0d9ca4aaf3967), [`d69b0f8`](https://github.com/iray-tno/hozo/commit/d69b0f808b22e167c4b7bbd50e9005e602715d70), [`d9f6017`](https://github.com/iray-tno/hozo/commit/d9f6017e4fd78e25d372c49a66045a4d6d0797fc)]:
  - @hozo/core@0.12.0
  - @hozo/primitives@0.12.0
  - @hozo/patterns@0.12.0
  - @hozo/form@0.12.0
  - @hozo/typography@0.12.0

## 0.11.0

### Minor Changes

- [#2859](https://github.com/iray-tno/hozo/pull/2859) [`482d6fd`](https://github.com/iray-tno/hozo/commit/482d6fd158f8e3a59a107397fdc1ad831748c623) Thanks [@iray-tno](https://github.com/iray-tno)! - Package manifests gain a `controlNames` channel, which records the props of a render prop's argument that name the control it draws, per platform. `@hozo/form`'s `Field` and `@hozo/ui`'s `Field` publish `{ web: ['id'], native: ['accessibilityLabel', 'accessibilityLabelledBy'] }`. The compiler derives it from source: either a `<label htmlFor>` or a `nativeID`-labelled `Text` wired to the `children(...)` argument, or the children handed on to a component that has one.
  
  Breaking: a `@hozo/compiler` older than this release rejects the new `@hozo/form` and `@hozo/ui` manifests as invalid. Upgrade `@hozo/*` together.

- [#2950](https://github.com/iray-tno/hozo/pull/2950) [`e6d8ab0`](https://github.com/iray-tno/hozo/commit/e6d8ab0ac4c9b766c671909f99dfdae024fef60c) Thanks [@iray-tno](https://github.com/iray-tno)! - `Markdown` draws tables, with each column aligned as the text asks, instead of showing their source. `<br>` in Markdown breaks a line.
  
  `Table`'s `scrollable` now works on the Web: a table too wide for its container scrolls sideways in a box of its own. Before, the prop reached the `<table>` as an unknown attribute. `TableHead` and `TableCell` in `@hozo/ui` also take `align="center"`.

- [#3026](https://github.com/iray-tno/hozo/pull/3026) [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `flex` and `inline-flex` with no direction now lay out the children of a `Button` or a `Link` in a row, as a browser does for `<button>` and `<a>`. They were stacked, so an icon stood above its label, `@hozo/ui`'s `Button` included.
  
  To keep a column, add `flex-col`, which means the same on both platforms. `Pressable` and the other boxes are still columns.

- [#2990](https://github.com/iray-tno/hozo/pull/2990) [`1c535ae`](https://github.com/iray-tno/hozo/commit/1c535ae412425d2fdee169d550b9b4c3dd4bb664) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `inline-flex` no longer sets `alignSelf: 'flex-start'`. That overrode the parent, so a `Button` inside `items-center` sat at the start instead of the centre, and in a plain column it was as wide as its text where the Web stretched it. The parent now places it, as in a browser.
  
  `Button`, `Badge`, `Chip`, `SegmentedControl` and the other `inline-flex` components become as wide as a plain column on React Native. To keep one at its own width, add `self-start`, which does the same on both platforms.

- [#3033](https://github.com/iray-tno/hozo/pull/3033) [`6df9e89`](https://github.com/iray-tno/hozo/commit/6df9e8964ef019830ae9e1a2a68f0aac0e12250f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `WindowedTable` to `@hozo/ui`: `Table`'s look for hundreds of rows, with sorting and row selection. A column of `@hozo/patterns`' `WindowedTable` takes `headerClassName` and `cellClassName`.

### Patch Changes

- [#2934](https://github.com/iray-tno/hozo/pull/2934) [`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `AlertDialog`, a question that needs an answer before anything else, such as confirming a delete. `title` and `description` are required and become its accessible name and description. On the Web its role is `alertdialog` and focus starts on the safe button. Escape and Android's Back decline, and a press on the scrim does nothing. When `onConfirm` returns a promise, both buttons are disabled until it settles. The safe button's default word is the `hozo.alertDialog.cancel` message.

- [#3006](https://github.com/iray-tno/hozo/pull/3006) [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c) Thanks [@iray-tno](https://github.com/iray-tno)! - `Alert` takes a `title`, an `action` and an `onDismiss`, which draws a dismiss button named after the alert. What is announced is the title and the message, not the buttons. An alert with none of the three renders as before.

- [#2956](https://github.com/iray-tno/hozo/pull/2956) [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a) Thanks [@iray-tno](https://github.com/iray-tno)! - A compiled `Button` keeps `aria-current`, `aria-pressed`, `aria-roledescription` and `onPointerDown` when they reach it in a spread, as the uncompiled one does. `Button` from `@hozo/ui` passes its props on that way, so it lost all four.

- [#2951](https://github.com/iray-tno/hozo/pull/2951) [`6ae026f`](https://github.com/iray-tno/hozo/commit/6ae026f746c85943de4c85f48c26981c06d004d2) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `CheckboxGroup`: several checkboxes under one question, with an optional box that chooses all of them and is mixed while some are chosen. A disabled option keeps its value and does not count towards "all". `Checkbox` takes `accessibilityHint` and `invalid`. On Android, a mixed `Checkbox` now keeps its name: TalkBack said only "mixed".

- [#3007](https://github.com/iray-tno/hozo/pull/3007) [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337) Thanks [@iray-tno](https://github.com/iray-tno)! - `Combobox` takes `multiple`: the list stays open after a choice, what is chosen is listed before the field with a remove button each, and Backspace in an empty field removes the last. `value` and `onValueChange` then hold an array, as `Listbox`'s do. A `Combobox` without it renders as before.

- [#2959](https://github.com/iray-tno/hozo/pull/2959) [`0c77093`](https://github.com/iray-tno/hozo/commit/0c770934df12702a5e7d12db4682015f051256e2) Thanks [@iray-tno](https://github.com/iray-tno)! - The component summaries in `@hozo/ui/spec.json`, which `hozo spec` and its MCP tool print, say what each component is for. They were the comments at the top of the source files, and `Badge` had the same text as `Alert`.

- [#2963](https://github.com/iray-tno/hozo/pull/2963) [`647e543`](https://github.com/iray-tno/hozo/commit/647e543652fe5ed5179dc95b91eac48604a65bd6) Thanks [@iray-tno](https://github.com/iray-tno)! - `Form` moves focus to the first error on the submission that reveals it. Most forms show no error until the first press, and that press called `onSubmit`, showed the errors and left focus on the button; only the second one moved it. If `onSubmit` moves focus itself, that is kept, and an error that arrives later, from a server, moves nothing. On the Web only: React Native has no way to move a screen reader to a field.

- [#2936](https://github.com/iray-tno/hozo/pull/2936) [`e466599`](https://github.com/iray-tno/hozo/commit/e46659991e1c3afb4738e03af704e6824467d3be) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `InputGroup`, `InputGroupStart` and `InputGroupEnd`: a field with a unit, an icon or a button inside its border. The group draws the border, focus ring, error and disabled looks from the state of the `Input` in it, and pressing its text focuses the field.

- [#2989](https://github.com/iray-tno/hozo/pull/2989) [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46) Thanks [@iray-tno](https://github.com/iray-tno)! - On iOS, the lower edge of text typed into `Input` and the other one-line fields is no longer cut off. iOS draws the text of a line taller than its font at the bottom of the field, so the tails of letters like "g" and "p" were missing.

- [#2940](https://github.com/iray-tno/hozo/pull/2940) [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add opt-in `HozoNativeControlsProvider` and `useHozoNativeControls` seam in `@hozo/behaviors` and wire it into the React Native halves of `Switch`, `Slider`, `BottomSheet`, `Menu`, `DatePicker`, and `NativeSelect` so applications can plug in platform-native controls (such as `@expo/ui` SwiftUI / Jetpack Compose adapters) with automatic fallback to Hozo's built-in accessible controls and zero changes to Web or default Native output.

- [#2981](https://github.com/iray-tno/hozo/pull/2981) [`e09a15b`](https://github.com/iray-tno/hozo/commit/e09a15b5ca00523db0142ead234349f33c23b3d7) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a control in a `Field` with an `error` now gets its error look, such as the red border of `Input`. `Field` handed over the error's text and never said the control was invalid, so only the Web drew it.

- [#2954](https://github.com/iray-tno/hozo/pull/2954) [`d5b7cd5`](https://github.com/iray-tno/hozo/commit/d5b7cd5b11398f414c46824522280e32e86a4bec) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a button or link in a `TableCell` keeps its own focus for a screen reader. The cell was read as one element, so VoiceOver could not reach the control inside it. In `Markdown`, a table cell with bold text or code is now read with its column's name, and a bold header names the cells under it.

- [#2945](https://github.com/iray-tno/hozo/pull/2945) [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `PasswordInput`, a password field with a button that shows what was typed, and `SearchInput`, a search field with a clear button. The password is hidden again when its form is submitted. Escape clears a search, and Enter calls `onSearch`, but not the Enter an IME takes. The built-in words are in `hozoMessages`. `Button` now keeps `onMouseDown` on the Web.

- [#2952](https://github.com/iray-tno/hozo/pull/2952) [`2ebaf4c`](https://github.com/iray-tno/hozo/commit/2ebaf4cfdf3d5814cea9a6d1edc044ed69cbf8b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Select`: a field that opens a list to choose one option from, with groups, descriptions and icons, styled by your theme. The list is a sheet on React Native. `name` submits the value in a Web form.

- [#3012](https://github.com/iray-tno/hozo/pull/3012) [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b) Thanks [@iray-tno](https://github.com/iray-tno)! - `Table` can sort and choose rows. `TableSortHead` is a header that is a button, with `aria-sort` on the Web and the direction in its name on React Native. `useRowSelection` holds which rows are chosen, for the checkboxes `TableSelectHead` and `TableSelectCell` draw. The application puts its own rows in order. A table that uses none of them renders as before.

- [#2947](https://github.com/iray-tno/hozo/pull/2947) [`6201369`](https://github.com/iray-tno/hozo/commit/6201369aac17245979651aea27881ce51a373307) Thanks [@iray-tno](https://github.com/iray-tno)! - Make `@hozo/ui`'s `Table` a real table on React Native. Its rows were all read as the first one, no cell was named with its column, and each column was sized from whichever cell was measured last. Text styles on `Table`, a section or a row now reach the cells inside it, as they do on the Web. Body text was drawn in the platform's default colour instead of the theme's.

- [#2943](https://github.com/iray-tno/hozo/pull/2943) [`cd6c333`](https://github.com/iray-tno/hozo/commit/cd6c333ff170c6438e32879186fd9290534c57dc) Thanks [@iray-tno](https://github.com/iray-tno)! - Draw a vertical `Separator` as tall as its row. It had no height on the Web under Tailwind's preflight, and one pixel on React Native. The `Separator` in Hozo's A2UI catalog had the same fault on the Web.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a), [`6ae026f`](https://github.com/iray-tno/hozo/commit/6ae026f746c85943de4c85f48c26981c06d004d2), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`647e543`](https://github.com/iray-tno/hozo/commit/647e543652fe5ed5179dc95b91eac48604a65bd6), [`9cc7d7a`](https://github.com/iray-tno/hozo/commit/9cc7d7a20d6070270cb0ec94001d18138fb2e39b), [`e466599`](https://github.com/iray-tno/hozo/commit/e46659991e1c3afb4738e03af704e6824467d3be), [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46), [`482d6fd`](https://github.com/iray-tno/hozo/commit/482d6fd158f8e3a59a107397fdc1ad831748c623), [`51c0c2d`](https://github.com/iray-tno/hozo/commit/51c0c2d4ba686516caa9a1442246fef7d21c7d6b), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`e09a15b`](https://github.com/iray-tno/hozo/commit/e09a15b5ca00523db0142ead234349f33c23b3d7), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4), [`2ebaf4c`](https://github.com/iray-tno/hozo/commit/2ebaf4cfdf3d5814cea9a6d1edc044ed69cbf8b6), [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b), [`6df9e89`](https://github.com/iray-tno/hozo/commit/6df9e8964ef019830ae9e1a2a68f0aac0e12250f), [`3eedcc0`](https://github.com/iray-tno/hozo/commit/3eedcc048a7cf6a554042bec356b5f03e87460b9)]:
  - @hozo/patterns@0.11.0
  - @hozo/core@0.11.0
  - @hozo/primitives@0.11.0
  - @hozo/form@0.11.0
  - @hozo/typography@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/core@0.10.1
  - @hozo/form@0.10.1
  - @hozo/patterns@0.10.1
  - @hozo/primitives@0.10.1
  - @hozo/typography@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`61abbfe`](https://github.com/iray-tno/hozo/commit/61abbfe509496dc2466ea6b26cac86c7da96ce1e), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/primitives@0.10.0
  - @hozo/core@0.10.0
  - @hozo/typography@0.10.0
  - @hozo/patterns@0.10.0
  - @hozo/form@0.10.0

## 0.9.0

### Patch Changes

- [#2798](https://github.com/iray-tno/hozo/pull/2798) [`21c9c46`](https://github.com/iray-tno/hozo/commit/21c9c46b0b1d5aae95d6a7f2c557247b546429ad) Thanks [@iray-tno](https://github.com/iray-tno)! - Classes that cost nothing on React Native no longer stop its build. A cursor
  shape it lacks (`cursor-not-allowed`, `cursor-grab`) becomes `cursor: 'auto'`
  with no report, and a `transition-*` with nothing to animate is one warning
  instead of an error per declaration. A layout that would come out wrong is still
  an error.
  
  `@hozo/ui`'s Button, Input and Combobox show the "not allowed" cursor on the Web
  when disabled, as the other controls do.
- Updated dependencies [[`812a88e`](https://github.com/iray-tno/hozo/commit/812a88eaae4db79f8a0e1356eb765593f14847be), [`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad), [`49d8611`](https://github.com/iray-tno/hozo/commit/49d8611af0b9feaea55e57e1fa69441a90c69789), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef), [`09cf1d5`](https://github.com/iray-tno/hozo/commit/09cf1d5b618b57b636ab308ea292c6981d3e797a), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`d4e13c8`](https://github.com/iray-tno/hozo/commit/d4e13c8691a08555e28e0fcd3949c64e453f85fd), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533), [`784eed3`](https://github.com/iray-tno/hozo/commit/784eed3d11654c697fd37245ea46c1cc24b2dc93)]:
  - @hozo/patterns@0.9.0
  - @hozo/primitives@0.9.0
  - @hozo/core@0.9.0
  - @hozo/typography@0.9.0
  - @hozo/form@0.9.0

## 0.8.0

### Minor Changes

- [#2582](https://github.com/iray-tno/hozo/pull/2582) [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020) Thanks [@iray-tno](https://github.com/iray-tno)! - Add optional `detail?: string` to `HozoCommand` (announced with the command label, excluded from ranking) and a matching `detailClassName` / `detailStyle` slot on `CommandPalette` across Web, Native, compiler style-slots lowering, and `@hozo/ui`.

- [#2575](https://github.com/iray-tno/hozo/pull/2575) [`f002c79`](https://github.com/iray-tno/hozo/commit/f002c7984f5e769001aefeb04bb16d8ff98ba803) Thanks [@iray-tno](https://github.com/iray-tno)! - Export machine-readable component and theme token specifications at `@hozo/ui/spec.json`, and include `Markdown` (`@hozo/ui/markdown`) and semantic tokens in `COMPONENTS.md`.

### Patch Changes

- [#2652](https://github.com/iray-tno/hozo/pull/2652) [`c0a7cc1`](https://github.com/iray-tno/hozo/commit/c0a7cc1be57f70f8248c5aa21935d3f450cef6ad) Thanks [@iray-tno](https://github.com/iray-tno)! - `Breadcrumb`'s parent links now show the theme's focus ring when reached from the keyboard, on the Web and on React Native.

- [#2695](https://github.com/iray-tno/hozo/pull/2695) [`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e) Thanks [@iray-tno](https://github.com/iray-tno)! - `Carousel` takes `picker`: a row of buttons after the slides, one per slide, to go straight to it. Each is named "Slide 2 of 3", and the current one is `aria-current` on the Web and selected on React Native. It is off by default. `@hozo/ui` draws each as an 8-pixel dot inside a 24-pixel target.

- [#2675](https://github.com/iray-tno/hozo/pull/2675) [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Carousel`, slides shown one at a time. On the Web it is a named carousel landmark, with previous and next before the slides, each slide a group named "2 of 3" in a polite live region, and a touch swipe that moves as the buttons do. On React Native the slides page under a finger, previous and next do the same for a screen reader, only the slide shown is in the accessibility tree, and pressing next announces the new position. Nothing rotates on its own. `@hozo/ui` draws it on a surface, with the controls and position in a row above the slides.

- [#2622](https://github.com/iray-tno/hozo/pull/2622) [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06) Thanks [@iray-tno](https://github.com/iray-tno)! - `CodeBlock` takes a `ref` to a new `CodeBlockHandle`. Its `scrollToLine(line)` scrolls the block until that line is in the middle, on the Web and on React Native, whether or not the block is windowed. `line` is the number the gutter shows; a number past either end goes to that end. On React Native it also moves screen-reader focus to the line, so TalkBack or VoiceOver reads it and goes on from there.

- [#2677](https://github.com/iray-tno/hozo/pull/2677) [`eacd641`](https://github.com/iray-tno/hozo/commit/eacd641e0aaf9d496ab306bbc50db028a5a3559a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ContextMenu`, a menu for a region. On the Web, a right-click opens it at the pointer, and Shift+F10 or the Menu key opens it from inside the region. On React Native, a long press opens it, and a screen reader is offered the same thing as a long-press action named after the menu. What opens is the menu `Menu` opens, with the same keys and focus. `@hozo/ui` draws it with Menu's panel and items.

- [#2701](https://github.com/iray-tno/hozo/pull/2701) [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ErrorBoundary` and `ErrorFallback` to `@hozo/ui`. A boundary given no `fallback` now shows a fallback drawn with your theme, with "Try again", announced to screen readers; `ErrorFallback` takes another `title`, `message`, `retryLabel` or extra `actions`, and its strings translate as `hozo.errorBoundary.*`. In every package, `onError` is now also called for errors caught by boundaries inside it, so one reporter at the root sees them all, and a reporter that throws no longer breaks the fallback. The bare fallback fits the space of what it replaces instead of centring itself, uses an `<h2>`, and takes focus only when focus was lost with the content. `describeError` is exported.

- [#2732](https://github.com/iray-tno/hozo/pull/2732) [`f3a4245`](https://github.com/iray-tno/hozo/commit/f3a424591ea90ebe49be4c9aaf8eaa9470aa1846) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep Native Markdown from crashing when streaming or editing a reply changes the number of inline tokens.

- [#2689](https://github.com/iray-tno/hozo/pull/2689) [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `NumberInput`'s field offers a screen reader the `increment` and `decrement` actions, named like its buttons ("Increase Guests"), so the value can be stepped from the field itself. The Web `TextInput` now accepts `accessible`, `accessibilityActions` and `onAccessibilityAction` in its types and drops them, as the compiled one does, instead of writing them to the `<input>`.

- [#2616](https://github.com/iray-tno/hozo/pull/2616) [`d61b4c5`](https://github.com/iray-tno/hozo/commit/d61b4c59c22f48f71fdc04e2a63102162d7bd155) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, each code line in `CodeLines` and `CodeBlock` is now selectable text, so part of the code can be copied. A selection stays inside one line; on iOS it takes the whole line. `Markdown`'s code blocks now show `CodeBlock`'s copy button. On the Web it appears wherever the browser has a clipboard. On React Native it appears once the app supplies one with `CodeClipboardProvider`.

- [#2661](https://github.com/iray-tno/hozo/pull/2661) [`43bf9f3`](https://github.com/iray-tno/hozo/commit/43bf9f3ac788e26a64d4761cebd43ef88df9f75e) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Chip` and `Separator`. `Chip` is a themed filter toggle or removable entry over the `@hozo/patterns` chip; its chosen look follows `aria-pressed` on Web and React Native. `Separator` is a one-pixel rule, across or upright, over the `@hozo/semantics` separator.

- [#2616](https://github.com/iray-tno/hozo/pull/2616) [`703c0be`](https://github.com/iray-tno/hozo/commit/703c0be31dc8f3fcf638b90dc0b6f9064e3edc7d) Thanks [@iray-tno](https://github.com/iray-tno)! - `Markdown` now draws a hard break, made with two spaces or a `\` at the end of a line, as a line break on the Web too. Before, the break showed only on React Native, and the Web turned it into a space. It also draws links when you pass `onLinkPress`. The link sits inside its sentence on both platforms, and pressing it calls `onLinkPress` with the address. Only `http:`, `https:` and `mailto:` addresses become links. Without `onLinkPress`, links show only their text, as before.

- [#2570](https://github.com/iray-tno/hozo/pull/2570) [`75e1d13`](https://github.com/iray-tno/hozo/commit/75e1d1351a6bea6af62138d50e79e99efdfefaa8) Thanks [@iray-tno](https://github.com/iray-tno)! - `Markdown`'s paragraphs and list markers take their size and colour from the class on `Markdown`, so `className="text-sm text-hozo-text-subtle"` styles the whole text. A line break inside a paragraph now shows as a space on React Native, as it does on the Web, instead of breaking the line.

- [#2567](https://github.com/iray-tno/hozo/pull/2567) [`2709bf6`](https://github.com/iray-tno/hozo/commit/2709bf635bc44544a63e1a4ce6914742de76bb63) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Markdown`, imported from `@hozo/ui/markdown`. It draws Markdown that arrives while the app runs, such as an agent's reply, with Hozo components, the same on the Web and React Native. It supports headings, emphasis, strikethrough, inline code, lists (including task lists), quotes, rules and fenced code. Text cut off partway, as a stream delivers it, renders as far as it has arrived. Raw HTML is dropped, images show their alternative text, and links show their text without navigating yet. The parser (marked's lexer, about 17 KB gzipped) is bundled only by apps that import this entry point.

- [#2675](https://github.com/iray-tno/hozo/pull/2675) [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `NumberInput` to `@hozo/ui`: a `spinbutton` field between a step-down and a step-up button, with `min`, `max` and `step`, a `null` value for an empty field, and typed text that is read, kept in bounds and rounded only when it is committed. New translatable messages: `hozo.numberInput.decrease` and `hozo.numberInput.increase`.

- [#2661](https://github.com/iray-tno/hozo/pull/2661) [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Progress` and `Spinner` to `@hozo/ui`. `Progress` is a named progress bar drawn from views on Web and React Native, read as a whole percentage, or busy with no value when the amount is unknown. `Spinner` is a turning ring named "Loading" (translatable as the new `hozo.spinner.label`), still under reduced motion, and silent when `decorative`.

- [#2661](https://github.com/iray-tno/hozo/pull/2661) [`e0d46ad`](https://github.com/iray-tno/hozo/commit/e0d46ad7043e164f08ecda8e0cc61ac2f036728d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Table` and its parts (`TableCaption`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`): a themed small table over the `@hozo/semantics` table, read as a table on Web and React Native, with rules between rows and `align="end"` for columns of amounts.

- [#2673](https://github.com/iray-tno/hozo/pull/2673) [`8d4b3a4`](https://github.com/iray-tno/hozo/commit/8d4b3a415e3f8ca642646ac2af08511d1ea6d81c) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Toaster`, a themed `@hozo/patterns` toast viewport that stacks toasts in the bottom end corner, and re-export `ToastProvider` and `useToast` so an app shows a toast with `useToast().show('Changes saved')`.
- Updated dependencies [[`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81), [`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`5c5e030`](https://github.com/iray-tno/hozo/commit/5c5e030fda14c77ccccba767fd76cf3e8422f433), [`3a4feaa`](https://github.com/iray-tno/hozo/commit/3a4feaa7e5c3a84ad061cc31f2a34e3c7aa79c06), [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020), [`eacd641`](https://github.com/iray-tno/hozo/commit/eacd641e0aaf9d496ab306bbc50db028a5a3559a), [`4d391e8`](https://github.com/iray-tno/hozo/commit/4d391e8a7b97a4af52009fa92badad13cdbc00b5), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`90e359d`](https://github.com/iray-tno/hozo/commit/90e359d0d4b7f0004fef0bf23cf4cd62bdcd47df), [`7e1d91f`](https://github.com/iray-tno/hozo/commit/7e1d91fc3acb60237c0306b1bc1c10da4921990d), [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4), [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc), [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed), [`d61b4c5`](https://github.com/iray-tno/hozo/commit/d61b4c59c22f48f71fdc04e2a63102162d7bd155), [`5c9c6cb`](https://github.com/iray-tno/hozo/commit/5c9c6cb41a7c726a4cd1a672ee709f5754a679ff), [`c6e5579`](https://github.com/iray-tno/hozo/commit/c6e5579469e3ced8fc1481424166000bfe4c830a), [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba), [`f4e5dc8`](https://github.com/iray-tno/hozo/commit/f4e5dc8d7036dc1c3eefa7e54d3640755df654ef), [`116f12c`](https://github.com/iray-tno/hozo/commit/116f12cfc382b33525b9ad359ac44a983f16535e), [`02e09e6`](https://github.com/iray-tno/hozo/commit/02e09e6bca6b96e21b07116259a9edc01dbd1385), [`4ac2645`](https://github.com/iray-tno/hozo/commit/4ac264586218c0d923c5c346dbd5678e0f641b03), [`53a39b0`](https://github.com/iray-tno/hozo/commit/53a39b04ddac82d93d01ccc2b4f2e6c1b7c06aea), [`14d55df`](https://github.com/iray-tno/hozo/commit/14d55dfc0e5c1cc33658dc1790d065af1e4bbd01), [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c), [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a), [`a8cb00a`](https://github.com/iray-tno/hozo/commit/a8cb00a84315613a541f826b18762e6ae3b94907), [`78171d1`](https://github.com/iray-tno/hozo/commit/78171d1ec6b07915a0332588a28cd26bfd4e070d), [`30f1b48`](https://github.com/iray-tno/hozo/commit/30f1b4815a86fd4c56782b3e9fa3f0caa30fb249), [`3c73f23`](https://github.com/iray-tno/hozo/commit/3c73f23ed9911530d4b405f9e05579588212d897)]:
  - @hozo/core@0.8.0
  - @hozo/patterns@0.8.0
  - @hozo/typography@0.8.0
  - @hozo/primitives@0.8.0
  - @hozo/form@0.8.0

## 0.7.0

### Patch Changes

- [#2557](https://github.com/iray-tno/hozo/pull/2557) [`2955deb`](https://github.com/iray-tno/hozo/commit/2955debd9255d3641d38fe374e46b23daf796fee) Thanks [@iray-tno](https://github.com/iray-tno)! - A `dark:` or breakpoint style in a `renderItem`, a `.map` callback or a `useMemo` no longer crashes a React Native app. The hook it needs was written into the callback, which React does not allow; it now goes to the component around it. The value is also added to the dependency list of a `useMemo` or `useCallback`, so the rows follow a theme change. A callback with no component around it is refused at build time.

- [#2512](https://github.com/iray-tno/hozo/pull/2512) [`397c339`](https://github.com/iray-tno/hozo/commit/397c3397c182b6dd8ddbbfab412ef1bb2fb44f12) Thanks [@iray-tno](https://github.com/iray-tno)! - `SegmentedControl` is no longer wider than its container. Its segments were meant to shrink rather than push the strip past its container, but the strip took its content's width with nothing capping it, so three labels in a phone header pushed a 320px page 2px past the screen. The strip now has `max-w-full`; at its natural width nothing changes.

- [#2526](https://github.com/iray-tno/hozo/pull/2526) [`d40d89d`](https://github.com/iray-tno/hozo/commit/d40d89d23817af18e111f8180f274d036fd38755) Thanks [@iray-tno](https://github.com/iray-tno)! - A selected today is readable in the calendars. Its underline is drawn in `on-accent` on the accent fill, where it used to be the fill's own colour and could not be seen, and on React Native the number takes the cell's colour for its state (on the fill, in a range, outside the month), as it already did on the Web.

- [#2523](https://github.com/iray-tno/hozo/pull/2523) [`8cb8495`](https://github.com/iray-tno/hozo/commit/8cb84953c691c9b25a412f4defeaeacc7ce0e174) Thanks [@iray-tno](https://github.com/iray-tno)! - The calendars' underline for today is now drawn on React Native too. It used to be a class kept in another module, which Native resolved at run time and could not draw, and which every build reported as unresolved. It is now written where the day is drawn, on a `View` around the number: Native draws it, and the Web keeps the same underline. `Pagination` and `Badge` combine their classes through `cx`, so no `@hozo/ui` component raises a class warning any more.

- [#2552](https://github.com/iray-tno/hozo/pull/2552) [`2329acf`](https://github.com/iray-tno/hozo/commit/2329acffa0cfef2feba7ae497cd5f6dbc44d345d) Thanks [@iray-tno](https://github.com/iray-tno)! - `@hozo/ui` now ships `COMPONENTS.md`, every component and its props in one file, for coding agents. Point yours at `node_modules/@hozo/ui/COMPONENTS.md`.

- [#2510](https://github.com/iray-tno/hozo/pull/2510) [`1b9557c`](https://github.com/iray-tno/hozo/commit/1b9557ce67f99c6ad190f0672a4480a7ab00bfa8) Thanks [@iray-tno](https://github.com/iray-tno)! - `Card`, `Accordion`, `Toolbar`, `Tree`, and the popups of `Menu`, `Listbox` and `Combobox` now set their text colour (`text-hozo-text-body`) as well as their background, like `Dialog`, `Drawer` and `Popover` already did. In dark mode their background turns dark; text that sets no colour of its own, such as a chart's legend and axis labels, kept the page's colour, and on a page that set none that was black on dark: 1.14:1. A chart in a dark `Card` now reads at 9.55:1, and at 5.75:1 in light mode.
- Updated dependencies [[`10429e5`](https://github.com/iray-tno/hozo/commit/10429e5d7a77a20871d44ac083b0b4d7edcd2606), [`6759f8f`](https://github.com/iray-tno/hozo/commit/6759f8f1affb9cb6f99c7843572f8233882ca6f9), [`ff9905e`](https://github.com/iray-tno/hozo/commit/ff9905e94397196d1027d00d0bcd53a0230d6414), [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2), [`9537e9f`](https://github.com/iray-tno/hozo/commit/9537e9fc50b274fdea963cf77156a81e69c13eb9), [`fdbc72e`](https://github.com/iray-tno/hozo/commit/fdbc72ee173d418bcff8612fc776d13edfcc4c63), [`2b1adb0`](https://github.com/iray-tno/hozo/commit/2b1adb03f20481df688f537f3812c05f47d5c4f2)]:
  - @hozo/primitives@0.7.0
  - @hozo/form@0.7.0
  - @hozo/typography@0.7.0
  - @hozo/core@0.7.0
  - @hozo/patterns@0.7.0

## 0.6.0

### Minor Changes

- [#2429](https://github.com/iray-tno/hozo/pull/2429) [`f4a6286`](https://github.com/iray-tno/hozo/commit/f4a62860d7c36e781ec71d5fe6146c750f2acdef) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Breadcrumb` to `@hozo/semantics` and the `@hozo/core` facade. Pass parent links and the current page to render a wrapping trail on Web and Native, with the existing Hozo navigation adapter handling link activation.
  
  `@hozo/ui` provides the same trail with themed parent links, current-page text, and separators.

### Patch Changes

- Updated dependencies [[`ffba3d5`](https://github.com/iray-tno/hozo/commit/ffba3d5f258b839d78a704f53d608063f799d913), [`bace67a`](https://github.com/iray-tno/hozo/commit/bace67ab73e78d35dce0bf2e0a856f79e807d620), [`dd5e2b0`](https://github.com/iray-tno/hozo/commit/dd5e2b07654c656ec278c16cf7290e65df06471e), [`c511943`](https://github.com/iray-tno/hozo/commit/c511943cdde0aff8deb44af394b79ea88d99710a), [`4d7cd69`](https://github.com/iray-tno/hozo/commit/4d7cd69db6a3cd7aca172c6abfb57aa5272298d9), [`4793350`](https://github.com/iray-tno/hozo/commit/479335089239cb0eb5f6a7814f490af06ca1bc2e), [`9aa5245`](https://github.com/iray-tno/hozo/commit/9aa52454f4332e93409bb6c4a9a7f658398cfad6), [`9fabdd4`](https://github.com/iray-tno/hozo/commit/9fabdd4c0c2b03e7612d26a5ea41890918dd4450), [`09f13ad`](https://github.com/iray-tno/hozo/commit/09f13ad2eddfbd1d76a79533f67057df6cff5569), [`ec0aa3f`](https://github.com/iray-tno/hozo/commit/ec0aa3f460ce508b34d8dfb5429ebe1b0a2c17de), [`514676d`](https://github.com/iray-tno/hozo/commit/514676d9447bf70a5089137bb7f80d9faac71598)]:
  - @hozo/core@0.6.0
  - @hozo/primitives@0.6.0
  - @hozo/patterns@0.6.0
  - @hozo/typography@0.6.0
  - @hozo/form@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`f5df34f`](https://github.com/iray-tno/hozo/commit/f5df34f217907007af93a1a3edb801a1009733e8)]:
  - @hozo/patterns@0.5.1
  - @hozo/core@0.5.1
  - @hozo/form@0.5.1
  - @hozo/primitives@0.5.1
  - @hozo/typography@0.5.1

## 0.5.0

### Minor Changes

- [#2080](https://github.com/iray-tno/hozo/pull/2080) [`8e7ebb0`](https://github.com/iray-tno/hozo/commit/8e7ebb0db6f0712b255717e8041a692a719dde23) Thanks [@iray-tno](https://github.com/iray-tno)! - `@hozo/patterns`, `@hozo/form` and `@hozo/ui` now ship version 2 of `hozo.manifest.json`. It carries the package's exports, with the compiler primitive each one is where it is one, the owner contracts per class prop, `textPublish` (the pattern components that render a string child inside a `View`), the classes the package's own code requests, its class joiners, and whether its sources are compiled by the consumer. `@hozo/form` ships a manifest for the first time.
  
  The compiler reads `textForwarding` from version 1 and version 2 alike, and still reads the version 1 files that `hozo manifest` writes. A compiler from before this release reads nothing from a version 2 manifest, so upgrade `@hozo/compiler` together with these packages, or text styles handed to a nested Text from `@hozo/ui`'s components are lost on React Native.

### Patch Changes

- Updated dependencies [[`e5c848d`](https://github.com/iray-tno/hozo/commit/e5c848de8f4ff732fc7fc4a2d343e34938df1800), [`55a4dff`](https://github.com/iray-tno/hozo/commit/55a4dff1b332a0a275c0c40d2b7516a90e9a720d), [`1585408`](https://github.com/iray-tno/hozo/commit/1585408e2fa23581c6b4b9a51fc8fc978d7e035b), [`14a5d69`](https://github.com/iray-tno/hozo/commit/14a5d69df011aefe076fe95ce9f4e539e63dbcf6), [`fd2f761`](https://github.com/iray-tno/hozo/commit/fd2f7613690fd5d95a78abc9bbdfd5cf3e7ccec4), [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d), [`25b982a`](https://github.com/iray-tno/hozo/commit/25b982a01af4aced3c574a12168bad7737aa51e8), [`e405d06`](https://github.com/iray-tno/hozo/commit/e405d0670a81f1e62cba4d359891ee04d780ef94), [`ce37d65`](https://github.com/iray-tno/hozo/commit/ce37d65abf5c33baf3ac03f0e14e0383325d264f), [`6202509`](https://github.com/iray-tno/hozo/commit/6202509a9dcbc5f70a789f71181ad60cdf0d37c3), [`70d5d22`](https://github.com/iray-tno/hozo/commit/70d5d228ee2a47aa343290d1bdeca9438ea86e15), [`6bf74bf`](https://github.com/iray-tno/hozo/commit/6bf74bfe5d7a6ab5daec57684e7bf714664c6e2c), [`129cf57`](https://github.com/iray-tno/hozo/commit/129cf57606c40599c34352f85caab5a38ab33da0), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`8e7ebb0`](https://github.com/iray-tno/hozo/commit/8e7ebb0db6f0712b255717e8041a692a719dde23), [`b4bc0e3`](https://github.com/iray-tno/hozo/commit/b4bc0e3bec63c02a0d97b55b256714985385372f), [`92dd0bf`](https://github.com/iray-tno/hozo/commit/92dd0bfd1da00d8d94ab6e62d6643c4b4a32b7e7), [`9a5c4ac`](https://github.com/iray-tno/hozo/commit/9a5c4ac57fdc996649a323c72b4be55aeb221cd7), [`42d209a`](https://github.com/iray-tno/hozo/commit/42d209a28c68625bd53c9020a72d4aed4ca38008), [`5b34340`](https://github.com/iray-tno/hozo/commit/5b34340442f3b965a2ab2478a2126976cc2083c2), [`b506b18`](https://github.com/iray-tno/hozo/commit/b506b1878a8cbb9cd2bf51f53dab020270562553), [`81d27ab`](https://github.com/iray-tno/hozo/commit/81d27ab01c4b732472499d098c847210355bad53), [`f12c2ce`](https://github.com/iray-tno/hozo/commit/f12c2ce32150fc8a8fb8df93a8935fed65b46105), [`7a2afc1`](https://github.com/iray-tno/hozo/commit/7a2afc14f3e738bbe31afc3a65a4dba03c0e7783), [`27537d4`](https://github.com/iray-tno/hozo/commit/27537d4b7e3333b193d60304e749be53ed9de4ff), [`4d5c352`](https://github.com/iray-tno/hozo/commit/4d5c35264598f870cfb6b5687e237bd9af03cb41), [`08f95e3`](https://github.com/iray-tno/hozo/commit/08f95e344e8efe417430d9a676e96a8ac9f46b52), [`1621dc6`](https://github.com/iray-tno/hozo/commit/1621dc6ac4b182d3ee6ced3e8167ba9d922feb07), [`99f46c1`](https://github.com/iray-tno/hozo/commit/99f46c196afb2a77572c41db22b4169163cffb48), [`42e3b9e`](https://github.com/iray-tno/hozo/commit/42e3b9ef734f5304436a5ccbb1136d79b7d5c033), [`6e69d43`](https://github.com/iray-tno/hozo/commit/6e69d43e99239ccf5263d7690739621f2946c767), [`efcd384`](https://github.com/iray-tno/hozo/commit/efcd3845c0dc073439bc8458c734ac62fa98b215), [`78f638c`](https://github.com/iray-tno/hozo/commit/78f638ce8383370c956074530c05a9db04856d64), [`cd0e5fd`](https://github.com/iray-tno/hozo/commit/cd0e5fd3e6c151d55917cb6eba0f3b5dde96fb52), [`b4cc4f6`](https://github.com/iray-tno/hozo/commit/b4cc4f6b4941ed6f9fb63ff1f942dad781b760e5), [`d85fee1`](https://github.com/iray-tno/hozo/commit/d85fee1b6162dde219133022cc3833f74768164a), [`135e8f2`](https://github.com/iray-tno/hozo/commit/135e8f2d7746b69e9643ba3748002bf354559215), [`e75af0b`](https://github.com/iray-tno/hozo/commit/e75af0ba22c10d74b67026272c704bc0e9fba7ab), [`b3cd864`](https://github.com/iray-tno/hozo/commit/b3cd864b49f275244b24f31227ec1f592b6f2e89), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`1c38aa7`](https://github.com/iray-tno/hozo/commit/1c38aa77c632e059773c5dec024458899ea3f1e8)]:
  - @hozo/primitives@0.5.0
  - @hozo/core@0.5.0
  - @hozo/patterns@0.5.0
  - @hozo/form@0.5.0
  - @hozo/typography@0.5.0

## 0.4.0

### Minor Changes

- [#1473](https://github.com/iray-tno/hozo/pull/1473) [`3ad9a9d`](https://github.com/iray-tno/hozo/commit/3ad9a9d10138f5aafa64d80971e628ab4434aa03) Thanks [@iray-tno](https://github.com/iray-tno)! - Accordion panels can animate opening and closing. The pattern now wraps each panel's content in a node of its own (`panelContentClassName`, and `panelContentStyle` on Native) and gives the Web panel its content's measured height as `--hozo-panel-height`; a closing panel is `inert` until its exit transition ends and then `hidden`. On Native, a panel whose classes ask for a `height` transition grows and shrinks through `HozoAnimated` and is removed when it reaches `0`. `@hozo/ui`'s Accordion uses this for a 200ms height transition, with its padding moved to the content node, and opens and closes at once under reduced motion.

- [#1243](https://github.com/iray-tno/hozo/pull/1243) [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1) Thanks [@iray-tno](https://github.com/iray-tno)! - Add a portable one-axis drag behavior, Splitter and ResizablePane. Panes resize with captured pointer drags, Web keyboard commands and Native accessibility actions, support logical sides and collapse/restore, and expose change/commit callbacks for application-owned persistence.

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

- [#1245](https://github.com/iray-tno/hozo/pull/1245) [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134) Thanks [@iray-tno](https://github.com/iray-tno)! - Add portable CodeLines and CodeBlock with application-supplied tokens, semantic line marks, hidden gutters, line numbers, wrapping, accessible scrolling and copy feedback. Supply Native clipboard access through CodeClipboardProvider. Pure model, Shiki connection and fence metadata helpers have independent subpaths; no highlighter or diff runtime is included.
  
  Del now renders a semantic `<del>` on Web instead of `<s>`. Strikethrough retains `<s>`; Ins adds `<ins>` with underline on Native.

### Patch Changes

- [#1495](https://github.com/iray-tno/hozo/pull/1495) [`f2ff323`](https://github.com/iray-tno/hozo/commit/f2ff323fed82e958c2d77a4024596819e707c54b) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep BottomSheet against the bottom edge on wide screens, with a compact maximum width and rounded top corners, so its placement matches its drag and detent controls.

- [#1353](https://github.com/iray-tno/hozo/pull/1353) [`e90b243`](https://github.com/iray-tno/hozo/commit/e90b2430e542706bff0c8c5001d94d1180b7d8a2) Thanks [@iray-tno](https://github.com/iray-tno)! - `BottomSheet` takes a `handleBarClassName` (and `handleBarStyle` on Native) for the bar drawn inside its handle, and renders that bar only when the prop is given. `@hozo/ui` used to draw its grabber with `before:` on the handle, which React Native has no host for, so a Native sheet showed an empty 24px band. It now draws the grabber through this slot, and it shows on both platforms.

- [#1467](https://github.com/iray-tno/hozo/pull/1467) [`0000563`](https://github.com/iray-tno/hozo/commit/00005632791538bd2bd98c4f7c8193e505189a0f) Thanks [@iray-tno](https://github.com/iray-tno)! - Refine `CodeBlock`'s default presentation with a sunken monospace caption header bar, a neutral top-end `Copy code` surface control with reduced-motion colour transition fallback, and a subtle inline-end gutter divider.

- [#1461](https://github.com/iray-tno/hozo/pull/1461) [`205b7a6`](https://github.com/iray-tno/hozo/commit/205b7a66a93fdfe3df702c4cd326abb3a4a0a9a4) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep ColorPicker slider markers visible with value-dependent light/dark outlines and a contrasting outer edge. Add a shared thumb-look callback without moving slider focus ownership.

- [#1480](https://github.com/iray-tno/hozo/pull/1480) [`82c2472`](https://github.com/iray-tno/hozo/commit/82c24723090e6f1b4c29f60017d8d1d10a639b62) Thanks [@iray-tno](https://github.com/iray-tno)! - Center ColorPicker slider thumbs with logical inline-start margins (`-ms-3`) instead of a physical `-translate-x-1/2`, and reverse ColorPicker track gradients (`to left`) and preset swatch arrow navigation under RTL on Web and React Native.

- [#1454](https://github.com/iray-tno/hozo/pull/1454) [`dd213a8`](https://github.com/iray-tno/hozo/commit/dd213a80eb389bbfc0df884941b7f5e18a35005a) Thanks [@iray-tno](https://github.com/iray-tno)! - CommandPalette's search field is a rounded field set in from the panel's edge, so its focus ring follows the panel's curve instead of being a rectangle whose top corners the panel cut off.

- [#1037](https://github.com/iray-tno/hozo/pull/1037) [`6b0c271`](https://github.com/iray-tno/hozo/commit/6b0c271b754c3ba96bf7efe8f241f8784a3e4081) Thanks [@iray-tno](https://github.com/iray-tno)! - A Text nested in `@hozo/ui`'s `Checkbox` or `Switch` now gets its label text styles on Native, as one in `Button` and `Alert` already did. The manifest extractor reads `@hozo/patterns`' Checkbox and Switch as hosts, and takes a `disabled` left in the rest spread as the caller's, so `disabled:` text follows the caller's own `disabled`.

- [#1038](https://github.com/iray-tno/hozo/pull/1038) [`f56c33a`](https://github.com/iray-tno/hozo/commit/f56c33a14738c3f71b2dd0690fad5fb6ef817133) Thanks [@iray-tno](https://github.com/iray-tno)! - A package component whose host is a pressable primitive now hands its `hover:`, `active:` and `focus-visible:` text classes to a Text the caller nests, on Native: the manifest records `hostStates`, and the caller's Text reads the host's state through `HozoText`.

- [#1338](https://github.com/iray-tno/hozo/pull/1338) [`97b956c`](https://github.com/iray-tno/hozo/commit/97b956c9ee6ef1bd0721bc09923c1bc9102b14f7) Thanks [@iray-tno](https://github.com/iray-tno)! - `Menu` and `Combobox` take `defaultOpen`, on Web and Native, as `Popover` and `Tooltip` already did: the menu opens with its first enabled item active, the combobox with its list showing and nothing active.
  
  `@hozo/ui`'s `CommandPalette` draws a focus ring on its field, inset so the panel does not clip it, and its shortcut hints are `text-hozo-text-muted`: on the active row, `text-hozo-text-subtle` was 4.26:1 in light.

- [#1298](https://github.com/iray-tno/hozo/pull/1298) [`e3730c7`](https://github.com/iray-tno/hozo/commit/e3730c735239b78d713e275429a568f047653a49) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Avatar` no longer clips its status dot. The avatar clipped everything inside it to its own corners, so a dot on a round avatar's edge was cut to a sliver. The picture now takes the avatar's corners itself, and the avatar does not clip. `@hozo/ui`'s Avatar rounds its picture on the Web too, which did not clip either.

- [#1352](https://github.com/iray-tno/hozo/pull/1352) [`c49b78b`](https://github.com/iray-tno/hozo/commit/c49b78b8daa63e0fdc2a44f6d83461960f71bf27) Thanks [@iray-tno](https://github.com/iray-tno)! - The Native `BottomSheet` comes up from the bottom edge over a scrim. Before, it was drawn at the top of the screen with no visible scrim. React Native drops `fixed`, so the pattern's root now fills its `Modal`. `@hozo/ui`'s root class also names `flex-row`, because `items-end` means the bottom edge only in a row.

- [#1320](https://github.com/iray-tno/hozo/pull/1320) [`4b50482`](https://github.com/iray-tno/hozo/commit/4b50482e7ce1085970cda578e17fe4deeffa7234) Thanks [@iray-tno](https://github.com/iray-tno)! - `backdrop:backdrop-blur-*` on a `Dialog` compiles for React Native and blurs behind the panel through the app's backdrop-filter adapter (`configureHozoBackdropFilter`). With no adapter the blur is left out and the scrim keeps its colour. `@hozo/ui`'s Dialog now blurs the page a little (`backdrop-blur-xs`) on both platforms.

- [#1303](https://github.com/iray-tno/hozo/pull/1303) [`79b0319`](https://github.com/iray-tno/hozo/commit/79b0319e7159d58d4cd15f997d6c1e88e16d6d4a) Thanks [@iray-tno](https://github.com/iray-tno)! - `Accordion` and `NativeSelect` show their chevrons on React Native. `@hozo/patterns`' `Accordion` takes an `indicator` callback, given each header's `expanded` and `disabled`, which draws a hidden node after the header, the same slot `Checkbox`, `Switch` and `RadioGroup` have. `@hozo/form`'s `NativeSelect` takes `indicatorClassName` for a hidden node after the value on React Native; the Web `<select>` draws its own. `@hozo/ui` uses both instead of an `::after` chevron, which React Native cannot draw.

- [#1361](https://github.com/iray-tno/hozo/pull/1361) [`262aca9`](https://github.com/iray-tno/hozo/commit/262aca978ebe1c79c61bac914b01f50e5768c0bc) Thanks [@iray-tno](https://github.com/iray-tno)! - A right-hand `Drawer` on React Native opens at the right edge and fills the height of the screen. It opened on the left, because a Native flex box is a column and `justify-end` moved the panel down instead of across. The Native `Drawer` root now fills its `Modal`, as the Web's `fixed inset-0` layer does.

- [#1299](https://github.com/iray-tno/hozo/pull/1299) [`6b49741`](https://github.com/iray-tno/hozo/commit/6b4974184ac98e9ca9a0bd3c717cfc3e23130a75) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `SegmentedControl` shows its whole labels. Each segment was `flex-1`, and Yoga sized a strip with no width of its own from those zero bases, so each label showed one letter. Segments are now `flex-auto`: as wide as their label, sharing any width the strip is given beyond that. On the Web a segment now also starts from its label width instead of an equal share.

- [#1319](https://github.com/iray-tno/hozo/pull/1319) [`93a606c`](https://github.com/iray-tno/hozo/commit/93a606c73bb13cf4d8fb909e173744c3df71d056) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a `calc()` of viewport and fixed lengths, such as `w-[calc(100vw-2rem)]`, is drawn as a runtime size from the window, as `w-[50vw]` already was. A `calc()` with a percentage or anything else still reports that Native cannot draw it. `@hozo/ui`'s `Dialog` uses it to keep a 1rem gutter on a phone on both platforms, where it ran edge to edge.

- [#1039](https://github.com/iray-tno/hozo/pull/1039) [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb) Thanks [@iray-tno](https://github.com/iray-tno)! - A Text nested in `@hozo/ui`'s `Checkbox` or `Switch` label now takes their `hover:`, `active:` and `focus-visible:` text classes on Native. `@hozo/patterns`' pressable provides its state through `HozoInteractionContext`, now in `@hozo/behaviors/pressable-interaction` and shared with `@hozo/primitives`, so the `HozoText` a caller's Text compiles to reads it.

- [#1455](https://github.com/iray-tno/hozo/pull/1455) [`2203152`](https://github.com/iray-tno/hozo/commit/2203152ba69c3c817f9984317ff829e042ac0a78) Thanks [@iray-tno](https://github.com/iray-tno)! - ResizablePane and Splitter paint a 1px divider line instead of an 8px filled band, keeping the 8px area a pointer grabs; the band shows as a tint only on hover and while dragging. A pane rounds the two corners on the edge it is placed against with the surface radius, so a filled pane no longer pokes square corners out of a rounded container.

- [#1453](https://github.com/iray-tno/hozo/pull/1453) [`0da97f8`](https://github.com/iray-tno/hozo/commit/0da97f861e93709b1fbbb0c1bd9490cb4ef404d7) Thanks [@iray-tno](https://github.com/iray-tno)! - SegmentedControl draws its segments as pills inside a sunken track, so the chosen segment's corners follow the track's wherever it sits, and its focus ring stands off the segment where it can be seen. A new `rounded-hozo-inset` radius token is added for a control inside a control.

- [#1254](https://github.com/iray-tno/hozo/pull/1254) [`9499425`](https://github.com/iray-tno/hozo/commit/94994254d4cc7efce6fa611ea22c1b03ada99118) Thanks [@iray-tno](https://github.com/iray-tno)! - `Slider` takes a `railClassName` and a `railStyle`: an `aria-hidden` element along the whole track, under the fill. `@hozo/ui`'s Slider draws its rail with it, where it used the track's `::before` before. React Native has no pseudo-elements, so the Native slider showed only its fill, and that fill sat at the top of the track. The rail and fill are now centred by insets, which leaves them 8px thick, where they were 4px.

- [#1649](https://github.com/iray-tno/hozo/pull/1649) [`95f90cd`](https://github.com/iray-tno/hozo/commit/95f90cd2b12e90929e0a1e58c0e3e0220557f9a0) Thanks [@iray-tno](https://github.com/iray-tno)! - The `@hozo/ui` Splitter and ResizablePane handle is now the 1px dividing line itself, and its focus ring, hover colour and drag colour are drawn on that line. Before, they filled an 8px box beside the line, which made the focus ring look off-centre. On Web the handle can be grabbed 4px either side of the line, including over a positioned surface next to the pane. The pattern now positions the handle and the ResizablePane wrapper with an inline `zIndex: 1`, which an explicit `style`/`handleStyle` can override.

- [#1456](https://github.com/iray-tno/hozo/pull/1456) [`b7dbcb9`](https://github.com/iray-tno/hozo/commit/b7dbcb9cac4636d887080c4c759ae08dff9aca4e) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, Switch's thumb slides and its track fades between colours when the value changes; with reduced motion the thumb moves at once. Native is unchanged.

- [#1467](https://github.com/iray-tno/hozo/pull/1467) [`c948e43`](https://github.com/iray-tno/hozo/commit/c948e43b57b508a8a3445a7e256ca504084843a7) Thanks [@iray-tno](https://github.com/iray-tno)! - Animate `Tree`'s branch chevron rotation (`transition-transform duration-150 ease-out`) when a branch opens or closes, with `motion-reduce:transition-none` under `prefers-reduced-motion: reduce`.

- [#1145](https://github.com/iray-tno/hozo/pull/1145) [`bc65476`](https://github.com/iray-tno/hozo/commit/bc654769284e1429e00028d8b6176cbdafab59c8) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Tree` branch can be opened and closed with a pointer. By default a press on a branch row now selects it and opens or closes it, on both platforms. Before this, the Web half only selected and the Native half only toggled.
  
  `toggleOn="marker"` makes only the marker open and close, for a `+` box or for a tree whose branches are things to choose. On React Native the row then offers expand and collapse as accessibility actions. `renderRow` receives a `toggle` for a marker it draws itself. `@hozo/ui`'s `Tree`, whose marker is a chevron, keeps the row behaviour.

- [#1134](https://github.com/iray-tno/hozo/pull/1134) [`ec7c2ab`](https://github.com/iray-tno/hozo/commit/ec7c2abe362f72f12ec263f59e009ddd626832a2) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, an `Avatar`'s initials are centred in its circle, and a `Skeleton` given a corner class such as `rounded-full` takes that shape. The Avatar lacked `flex`, which a React Native View has by default and a `<span>` does not. The Skeleton's default `rounded-hozo-control` sat beside the caller's corner class and won by stylesheet order; it is now added only when the caller's `className` names no corners.

- [#1309](https://github.com/iray-tno/hozo/pull/1309) [`660ddcb`](https://github.com/iray-tno/hozo/commit/660ddcb53498dd9d85511f275cbec9cf13ac46be) Thanks [@iray-tno](https://github.com/iray-tno)! - `Dialog` centres itself on the Web with `m-auto`. A modal `<dialog>` relies on the browser's `margin: auto`, which Tailwind's preflight and other margin resets zero, so it opened in the top-left corner.

- [#1148](https://github.com/iray-tno/hozo/pull/1148) [`34fef26`](https://github.com/iray-tno/hozo/commit/34fef2610141418d48e9e73c773f2eb9cbf110f2) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a `Stepper`'s step numbers and an `OtpInput`'s characters are centred in their boxes, and a step's indicator keeps its size. Their class lists lacked `flex`. A React Native View has it by default, but the `<li>`, `<button>` and `<span>` the Web renders do not. A test now checks every class list in the package that arranges children for `flex` or `grid`.
  
  `useFormSubmit` is re-exported from `@hozo/ui`. A `Button` is not a submit button, so this hook is how it submits the `Form` it is in, and it no longer needs `@hozo/form` installed beside it.
- Updated dependencies [[`3ad9a9d`](https://github.com/iray-tno/hozo/commit/3ad9a9d10138f5aafa64d80971e628ab4434aa03), [`e90b243`](https://github.com/iray-tno/hozo/commit/e90b2430e542706bff0c8c5001d94d1180b7d8a2), [`d7dd5b9`](https://github.com/iray-tno/hozo/commit/d7dd5b9d91a77c6cf647ba2de6fb321f8e558613), [`27536fc`](https://github.com/iray-tno/hozo/commit/27536fc602947b8928df7fa4d8940363fc0e3a67), [`99892e2`](https://github.com/iray-tno/hozo/commit/99892e25f536991e2966aa60769bd7155d5d8336), [`6dd5256`](https://github.com/iray-tno/hozo/commit/6dd525626b8535772381dfb7c28dac665a063a16), [`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6), [`d674538`](https://github.com/iray-tno/hozo/commit/d674538468608c9aa128494f983bf022722c4337), [`38ac1a9`](https://github.com/iray-tno/hozo/commit/38ac1a9521cb83e714471d76885925aa9bd6ade8), [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35), [`7ad0aaa`](https://github.com/iray-tno/hozo/commit/7ad0aaa1ea5db43cb04d4cb4f471e738265f4f1e), [`1b54676`](https://github.com/iray-tno/hozo/commit/1b54676fbc476f848d2e834a9443fde0bf888ce9), [`301e475`](https://github.com/iray-tno/hozo/commit/301e475d88e4628517a9b4fb2b2f0a245af62144), [`2c37b3c`](https://github.com/iray-tno/hozo/commit/2c37b3cccc43c7671c61c5f46b81e60fc5ba82a2), [`3fb505a`](https://github.com/iray-tno/hozo/commit/3fb505a3ce6a7793eef0037ec27d72edea0abf27), [`205b7a6`](https://github.com/iray-tno/hozo/commit/205b7a66a93fdfe3df702c4cd326abb3a4a0a9a4), [`82c2472`](https://github.com/iray-tno/hozo/commit/82c24723090e6f1b4c29f60017d8d1d10a639b62), [`0b1a810`](https://github.com/iray-tno/hozo/commit/0b1a810adccf701a2b1ec76b9cc61af484e7282d), [`54aa3b3`](https://github.com/iray-tno/hozo/commit/54aa3b34fe5628f0d90a6171ca51a6238a62a44e), [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1), [`b0c6f22`](https://github.com/iray-tno/hozo/commit/b0c6f220c74d8a5c5a0c13bcf5fc9f8b97a25419), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`ffd5b6b`](https://github.com/iray-tno/hozo/commit/ffd5b6bbb0021d512d416fc5d8ae7441cc18c463), [`97b956c`](https://github.com/iray-tno/hozo/commit/97b956c9ee6ef1bd0721bc09923c1bc9102b14f7), [`e3730c7`](https://github.com/iray-tno/hozo/commit/e3730c735239b78d713e275429a568f047653a49), [`c49b78b`](https://github.com/iray-tno/hozo/commit/c49b78b8daa63e0fdc2a44f6d83461960f71bf27), [`381b826`](https://github.com/iray-tno/hozo/commit/381b826b09abefbc36c17ceb812ad13d528d818b), [`4b50482`](https://github.com/iray-tno/hozo/commit/4b50482e7ce1085970cda578e17fe4deeffa7234), [`79b0319`](https://github.com/iray-tno/hozo/commit/79b0319e7159d58d4cd15f997d6c1e88e16d6d4a), [`262aca9`](https://github.com/iray-tno/hozo/commit/262aca978ebe1c79c61bac914b01f50e5768c0bc), [`d6beff8`](https://github.com/iray-tno/hozo/commit/d6beff866c9b57a9d7bcf12bf7ab16622dcde78c), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`272063f`](https://github.com/iray-tno/hozo/commit/272063f6f13901c9b919e987b496f6cf7d7c1952), [`701eb1f`](https://github.com/iray-tno/hozo/commit/701eb1fdd1abce723bad1f8d8faad98b3fc6dcd5), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`eb31fc7`](https://github.com/iray-tno/hozo/commit/eb31fc745fb581ee06db50e10db3b0aa60518870), [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950), [`4b50034`](https://github.com/iray-tno/hozo/commit/4b500340d7b3ec96066a6a37c8c23d326a9f73ef), [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`9499425`](https://github.com/iray-tno/hozo/commit/94994254d4cc7efce6fa611ea22c1b03ada99118), [`95f90cd`](https://github.com/iray-tno/hozo/commit/95f90cd2b12e90929e0a1e58c0e3e0220557f9a0), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b), [`242253d`](https://github.com/iray-tno/hozo/commit/242253da3910698e0838d74cbc9d51e1ca5995d6), [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134), [`6901bd2`](https://github.com/iray-tno/hozo/commit/6901bd2ed536d9482b3cb273cae9059a803b14b4), [`98c1e65`](https://github.com/iray-tno/hozo/commit/98c1e65e578b885bd8184dd2eee1617b6d01cfbc), [`bc65476`](https://github.com/iray-tno/hozo/commit/bc654769284e1429e00028d8b6176cbdafab59c8), [`e7d97e9`](https://github.com/iray-tno/hozo/commit/e7d97e981615355534d0ea20c4a70410556cbda4)]:
  - @hozo/patterns@0.4.0
  - @hozo/primitives@0.4.0
  - @hozo/core@0.4.0
  - @hozo/typography@0.4.0
  - @hozo/form@0.4.0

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

- [#821](https://github.com/iray-tno/hozo/pull/821) [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `FileDropzone`. It is a button that opens the file picker, with dropping files on it as a shortcut on the Web. Every pick is sorted by `accept`, the size limits and the count, and what was added and what was refused (with each reason) is announced in one sentence. On React Native it opens the application's `pickFiles`, or `expo-document-picker` when installed. With neither, it is disabled and says no picker is available.

- [#809](https://github.com/iray-tno/hozo/pull/809) [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `OtpInput`, for a one-time code or a PIN. It is one real input drawn as cells, so a screen reader finds one field ("Verification code, 6 characters"), and a pasted or autofilled code lands at once. It asks each platform for a one-time code: `autocomplete="one-time-code"` on the Web, `textContentType="oneTimeCode"` on iOS and `autoComplete="sms-otp"` on Android. `mask` turns it into a PIN. The active and filled cells are styled by class lists the pattern applies, so the look reaches React Native as well.

- [#797](https://github.com/iray-tno/hozo/pull/797) [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Pagination`: numbered pages with previous and next, inside a `<nav>` named "Pagination". The current page is marked with `aria-current="page"` (`selected` on Native), and the ends are disabled in place rather than removed. With `getPageHref` every page is a link, which on Native goes through the installed router. The current page and the disabled ends are styled by class lists the pattern applies (`currentItemClassName`, `disabledItemClassName`), so the same look reaches React Native, where there are no selectors.

- [#798](https://github.com/iray-tno/hozo/pull/798) [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Stepper`: where a person is in a process of several steps. Each step is read with its position and status in words ("Step 2 of 3: Profile, current"), so the status is never carried by colour alone. The current step is marked `aria-current="step"` on the Web and `selected` on Native. With `onStepPress` the steps are buttons. Each status has class lists for the step and its indicator, applied by the pattern, so the look reaches React Native as well.

### Patch Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Resolve Native pattern class-name slots through the project's runtime class resolver. Pattern controls now share the primitive interaction engine and deliver hover, focus, focus-visible and pressed facts to their actual owners instead of reporting pressed alone.
  
  Static interaction styles are additionally wired for Chip, ColorPicker swatches, Pagination page controls and CommandPalette pointer-state item slots. Selection slots and nested controls retain their own ownership: a remove button does not inherit its row's focus, and a command item does not borrow the input's focus. Other static state slots and semantic predicates remain subject to their existing diagnostics.
  
  Styled Button receives a pressed look; Checkbox and Switch indicators are real elements on both platforms rather than Native-invisible pseudo-elements. Non-transition Native Pressables and their Text children no longer allocate animation values/listeners. Interaction ownership remains mounted when transitions are added or removed. This removes idle animation work, not every initial-mount cost or every platform delivery difference; measured list mount/update tradeoffs remain tracked separately.

- [#802](https://github.com/iray-tno/hozo/pull/802) [`f416f23`](https://github.com/iray-tno/hozo/commit/f416f2374745bb6f728b7eaa288126128301fc60) Thanks [@iray-tno](https://github.com/iray-tno)! - `Pagination`'s controls are now `inline-flex`, so their 36px minimum size also applies to the link version (`getPageHref`). Before, an `<a>` was inline, and its targets came out about 21×17px.
- Updated dependencies [[`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0), [`8e110be`](https://github.com/iray-tno/hozo/commit/8e110be92d0ea8d435ecd1f5e7dcfb236b00b368), [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b), [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a), [`ace032d`](https://github.com/iray-tno/hozo/commit/ace032d26b7e9e50aecf058cd222f7b362a3f225), [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`42d0e77`](https://github.com/iray-tno/hozo/commit/42d0e7772061d498b1bc2a1ae170cea93607ba10), [`8a7c8c7`](https://github.com/iray-tno/hozo/commit/8a7c8c73dc20d025a10ae5fe472bb81dc8659ce7), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f), [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92), [`18a0e93`](https://github.com/iray-tno/hozo/commit/18a0e93cac8a778ca919c23d0ccfe7a65c506ef6)]:
  - @hozo/patterns@0.3.0
  - @hozo/core@0.3.0
  - @hozo/form@0.3.0
  - @hozo/primitives@0.3.0
  - @hozo/typography@0.3.0

## 0.2.0

- Introduce styled buttons, fields/inputs, toggles, slider, accordion, tabs, overlays, selection widgets, calendar/pickers, cards/layout and feedback components over primitives, patterns and forms.
- Ship literal-class TSX source and `theme.css` tokens for the consumer’s own Hozo build, not prebuilt component CSS. Override paired light/dark tokens in the application theme.
- Add focus-ring, contrast, target-size, selected-state and 4px layout-grid checks. Native widget slots are not universal runtime class resolution; use documented style props where required.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/core@0.2.0
  - @hozo/primitives@0.2.0
  - @hozo/patterns@0.2.0
  - @hozo/form@0.2.0
  - @hozo/typography@0.2.0
