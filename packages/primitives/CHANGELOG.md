# @hozo/primitives

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.14.0
  - @hozo/engine@0.14.0

## 0.13.0

### Minor Changes

- [#3168](https://github.com/iray-tno/hozo/pull/3168) [`b446790`](https://github.com/iray-tno/hozo/commit/b4467905f8fee4f3790dea737aa43e208a519bbb) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: classes passed to a `Button`, a `Checkbox` or a `Switch` now reach every `Text` inside it, and so do the component's own disabled colours. Before, only bare words took them: `<Button className="text-red-500"><Text>Save</Text></Button>` kept the button's own colour, and a component of your own that draws the label got none of the button's text styles.
  
  A `Text`'s own classes still win. This also holds for a component you write on `Pressable`. The compiled output needs `@hozo/primitives` and `@hozo/patterns` of this version, so update every `@hozo/*` package together.

- [#3206](https://github.com/iray-tno/hozo/pull/3206) [`df2fb7c`](https://github.com/iray-tno/hozo/commit/df2fb7c07afb8baa25b4133a4fd4fda620055c2e) Thanks [@iray-tno](https://github.com/iray-tno)! - An uncompiled `Pressable` on the Web keeps the `tabIndex` it is given, as a compiled one does; it was always 0. `View` takes `onFocus`, `onBlur` and `onKeyDown`, and `Checkbox` takes `ref` and `tabIndex`.

### Patch Changes

- [#3283](https://github.com/iray-tno/hozo/pull/3283) [`59248ee`](https://github.com/iray-tno/hozo/commit/59248ee3c8a932b4bf3ddfa50e2b80c756968e4c) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: an expression on its own, such as `<Button>{label}</Button>` or `<View>{count}</View>`, is drawn when it is text. So is text a component gets through a spread, `<Button {...props} />`. Only text written beside a string, `Tell {name}`, was. Compiled output calls `hozoLooseText` from `@hozo/core` for this, so update the two together.
  
  A caller's text classes also beat a component's own on text written straight in a `View`, as they already did on a `Text`: `<View className={cx('text-gray-900', className)}>Hi</View>`.

- [#3250](https://github.com/iray-tno/hozo/pull/3250) [`d033429`](https://github.com/iray-tno/hozo/commit/d0334290bc0067d49210910825294d7cf3728e40) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: children are no longer lost, or counted as one, in two more ways of writing a component. With several spreads (`<View {...extra} {...props} className="space-y-2" />`) or a member (`{...props.viewProps}`), `space-*`, `divide-*`, `grid`, `before:` and `after:` keep the children. And `grid`, `space-*` and `divide-*` count what is inside a fragment, as on the Web: `<>{items}</>` took one grid cell and no spacing.

- [#3316](https://github.com/iray-tno/hozo/pull/3316) [`0b76b17`](https://github.com/iray-tno/hozo/commit/0b76b174c6636d3e26986e3292158a6e378dfe5c) Thanks [@iray-tno](https://github.com/iray-tno)! - Fixes on React Native, found by using the components on a phone:
  
  - `NativeSelect` shows its choices on Android in a sheet at the bottom of the screen. They were unstyled rows with no background at the top of it, the first under the status bar.
  - `Toaster` puts toasts at the bottom of the screen, clear of the home indicator. They were drawn where the `Toaster` was written. Put `PortalProvider` from `@hozo/behaviors` around the app: without one, they are at the bottom of the view the `Toaster` is in.
  - A text field keeps its padding when it is focused on Android. The focus ring moved its text and caret to the left.
  - `Carousel` keeps its dots under the slides in a column with room to spare. The slides took all the height.
  - `Drawer` has no border, and no line of the page shows along the edge it stands on.

- [#3289](https://github.com/iray-tno/hozo/pull/3289) [`8e31400`](https://github.com/iray-tno/hozo/commit/8e31400e6032fe5edcf966524682b091c7438a4b) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: text is drawn in three more places it was lost: with several spreads on one element, `<View {...view} {...rest} />`; from a prop that is spread, `<View {...props.view} />`; and when a `Pressable`'s function child returns it, `<Pressable>{({ pressed }) => (pressed ? 'Down' : label)}</Pressable>`.

- [#3299](https://github.com/iray-tno/hozo/pull/3299) [`541db38`](https://github.com/iray-tno/hozo/commit/541db383b95b7f4bb38f40bfdf735843a38c3477) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native: children that any spread brings are drawn, whatever the spread is: what a hook returns (`const view = useView()`, `<View {...view} />`) and what a call returns (`<View {...make()} />`), with a divider, a grid or a `before:` around them too.
- Updated dependencies [[`3c18393`](https://github.com/iray-tno/hozo/commit/3c183934581bc7769ab3301b9ca25f082d5f712e), [`c2643a2`](https://github.com/iray-tno/hozo/commit/c2643a22e690bb7af10f7fcc1f050d492896aa3d), [`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131), [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e), [`7ef781f`](https://github.com/iray-tno/hozo/commit/7ef781f01c6620232ca0c6da7aaf50e6bf8221a6), [`31845de`](https://github.com/iray-tno/hozo/commit/31845dec08c556619ccbeeda0c7b788f4c9c9573), [`c5100a2`](https://github.com/iray-tno/hozo/commit/c5100a2ef7818be347ceeb076345b147f362edfb), [`795f57c`](https://github.com/iray-tno/hozo/commit/795f57c11399ae306aebc3a67dcb4868caa25b6e)]:
  - @hozo/behaviors@0.13.0
  - @hozo/engine@0.13.0

## 0.12.0

### Patch Changes

- [#3157](https://github.com/iray-tno/hozo/pull/3157) [`1429890`](https://github.com/iray-tno/hozo/commit/14298909357268f38808700b62cee391d69a0eb5) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, `accessibilityLanguage` becomes the element's `lang`, so a screen reader can switch voice for it. It had no effect there before.

- [#3126](https://github.com/iray-tno/hozo/pull/3126) [`ede9e72`](https://github.com/iray-tno/hozo/commit/ede9e7216870005db1d849e6fc96c350719356af) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a text class you pass to a component built on a pressable reaches its label, as it does on the Web. `<Button className="bg-amber-300 text-black">Save</Button>` draws black words now, and `text-2xl` and `font-black` work the same way. This goes for `Button`, for links, and for your own components that put a `className` on a `Pressable`.
  
  The label takes it where the text is a direct child of the pressable. A `Text` inside a `View` inside the pressable keeps the pressable's own text classes, without the ones you pass.
- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`18aac5f`](https://github.com/iray-tno/hozo/commit/18aac5fa417e94fb4602ad8fd962468bd8561eb5), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0
  - @hozo/behaviors@0.12.0

## 0.11.0

### Patch Changes

- [#2956](https://github.com/iray-tno/hozo/pull/2956) [`a9079a2`](https://github.com/iray-tno/hozo/commit/a9079a28f3badd46b42e0b21f0561ac39c4be23a) Thanks [@iray-tno](https://github.com/iray-tno)! - A compiled `Button` keeps `aria-current`, `aria-pressed`, `aria-roledescription` and `onPointerDown` when they reach it in a spread, as the uncompiled one does. `Button` from `@hozo/ui` passes its props on that way, so it lost all four.

- [#2945](https://github.com/iray-tno/hozo/pull/2945) [`9cc7d7a`](https://github.com/iray-tno/hozo/commit/9cc7d7a20d6070270cb0ec94001d18138fb2e39b) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, Enter that accepts an IME conversion no longer calls `TextInput`'s `onSubmitEditing`, so a Japanese, Chinese or Korean word is not submitted half converted. `Combobox` and `CommandPalette` leave the IME its arrow keys, Enter and Escape too.

- [#2989](https://github.com/iray-tno/hozo/pull/2989) [`3121c7f`](https://github.com/iray-tno/hozo/commit/3121c7fe621afe56a517fb01cd5d2d49a9ec7f46) Thanks [@iray-tno](https://github.com/iray-tno)! - On iOS, the lower edge of text typed into `Input` and the other one-line fields is no longer cut off. iOS draws the text of a line taller than its font at the bottom of the field, so the tails of letters like "g" and "p" were missing.

- [#2945](https://github.com/iray-tno/hozo/pull/2945) [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `PasswordInput`, a password field with a button that shows what was typed, and `SearchInput`, a search field with a clear button. The password is hidden again when its form is submitted. Escape clears a search, and Enter calls `onSearch`, but not the Enter an IME takes. The built-in words are in `hozoMessages`. `Button` now keeps `onMouseDown` on the Web.

- [#2965](https://github.com/iray-tno/hozo/pull/2965) [`8b3f483`](https://github.com/iray-tno/hozo/commit/8b3f483baed26446c01c7f0592d94fd88b4b18f4) Thanks [@iray-tno](https://github.com/iray-tno)! - `RefreshControl` can be imported from `@hozo/core`, as the documentation says. Only `HozoRefreshControl` was exported. A compiled app worked, because the compiler replaces the import, but TypeScript refused the name and code Hozo does not compile got `undefined`.
- Updated dependencies [[`3c449d7`](https://github.com/iray-tno/hozo/commit/3c449d71a821b1af8afdd438b405fdda24bf9b41), [`e34b6bf`](https://github.com/iray-tno/hozo/commit/e34b6bf0b2babf552e32d214dc9809819ae25c0c), [`cfb4f5d`](https://github.com/iray-tno/hozo/commit/cfb4f5d9296fef618fcd402472e5962b3ec00a11), [`6fff525`](https://github.com/iray-tno/hozo/commit/6fff5253b12827f2b4d71d1333b43d2e3d6f2337), [`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`9c17bcd`](https://github.com/iray-tno/hozo/commit/9c17bcd984e4713581bd0104a74885569969e44d), [`edbd3d3`](https://github.com/iray-tno/hozo/commit/edbd3d382c1a50b6dcf4cbb64ca24484b8353679), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b), [`289c00a`](https://github.com/iray-tno/hozo/commit/289c00af617a711474108c48c6f3fbb4c8e542f5), [`b975d9a`](https://github.com/iray-tno/hozo/commit/b975d9aa779770745d8d9bba5878b800f802170b)]:
  - @hozo/behaviors@0.11.0
  - @hozo/engine@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/behaviors@0.10.1
  - @hozo/engine@0.10.1

## 0.10.0

### Minor Changes

- [#2824](https://github.com/iray-tno/hozo/pull/2824) [`61abbfe`](https://github.com/iray-tno/hozo/commit/61abbfe509496dc2466ea6b26cac86c7da96ce1e) Thanks [@iray-tno](https://github.com/iray-tno)! - Lay out the children of `Pressable` and `TouchableOpacity` as a column on the Web, as React Native does. `flex-row`, `items-center`, `justify-center` and `gap-*` now work on them without `flex`.
  
  **Breaking on the Web:** a `Pressable` with several children, or with text beside an element, used to put them on one line and now stacks them. `flex` alone no longer makes a row, and the compiler says so (`FLEX_DIRECTION_UNSAID`). Write `flex-row`. A `Pressable` with `href` is now a block of its own instead of flowing inside a line; use `Link` there.

### Patch Changes

- [#2817](https://github.com/iray-tno/hozo/pull/2817) [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf) Thanks [@iray-tno](https://github.com/iray-tno)! - Make four React Native spellings work on the Web:
  
  - `<Pressable style={({ pressed }) => …}>` keeps its style, and a child written as `{({ pressed }) => …}` is drawn.
  - `<ScrollView contentContainerStyle>` styles the content, including `gap`, `alignItems` and `flexGrow`. It used to reach the page as an HTML attribute. `contentInset`, `bounces` and the platform scroller's other props no longer do either.
  - `{'\n'}` in a `Text`, `Paragraph` or `Heading` is a line break, and so is one in a string from your data. `whitespace-*` classes still decide.
  - A `ScrollView` given callbacks or a spread can be scrolled from the keyboard, as a plain one could.
- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0
  - @hozo/behaviors@0.10.0

## 0.9.0

### Minor Changes

- [#2790](https://github.com/iray-tno/hozo/pull/2790) [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533) Thanks [@iray-tno](https://github.com/iray-tno)! - `View` and the semantic containers take `inert`, for a subtree that stays on the page but must not be reached: a closed drawer, an off-screen slide, a copy drawn only to be measured. On the Web it is the `inert` attribute. React Native has none, so the compiler writes `pointerEvents="none"` and the props that hide the subtree from TalkBack and VoiceOver; a hardware keyboard can still focus a control inside. A box that is both `aria-hidden` and `inert` no longer gets the `A11Y_HIDDEN_BUT_FOCUSABLE` warning.

### Patch Changes

- [#2792](https://github.com/iray-tno/hozo/pull/2792) [`6535b25`](https://github.com/iray-tno/hozo/commit/6535b253a5b927043d651cedc9b36651c57620ad) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack says how long a `FlatList` is and where each row sits: "In list Inbox, 60 items", then "41 of 60". With `numColumns` it says the length only. React Native 0.87 and 0.88 crash when a list says its length, so nothing changes there.

- [#2784](https://github.com/iray-tno/hozo/pull/2784) [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a value written between strings is drawn again. `<Pressable>Pressed {count} times</Pressable>` showed "Pressed" and "times" on two lines and lost the number; it is now one line of text with the spaces you wrote. The same holds in a `View`, and an element in that place, as in `Save {icon}`, still renders as itself.

- [#2801](https://github.com/iray-tno/hozo/pull/2801) [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6) Thanks [@iray-tno](https://github.com/iray-tno)! - On Android with React Native 0.89 or later, TalkBack no longer counts the rows of a `Table` or `WindowedTable` inside a `FlatList` as items of that list. A cell was read as "Coffee, 1 of 60".
- Updated dependencies [[`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/engine@0.9.0
  - @hozo/behaviors@0.9.0

## 0.8.0

### Minor Changes

- [#2688](https://github.com/iray-tno/hozo/pull/2688) [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d) Thanks [@iray-tno](https://github.com/iray-tno)! - `View` and the semantic containers (`Fieldset`, `Section`, `ListItem` and the rest) take `onFocusWithinChange`, called with `true` when focus moves inside and `false` when it leaves. Moving between two fields inside does not call it, so a form section can, for example, hold its validation until the user leaves it. On the Web it is the element's bubbling `focus` and `blur`, composed with any `onFocus`/`onBlur` the element also has; on React Native, where focus events do not bubble, the compiler wraps the children in the store `focus-within:` already counts with.

- [#2688](https://github.com/iray-tno/hozo/pull/2688) [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a) Thanks [@iray-tno](https://github.com/iray-tno)! - `TableRow` takes `onPress`, with the same contract as `ListItem`'s. It is a press anywhere in the row, for a pointer or a finger. A press on a control inside the row stays that control's, so a row that toggles its own checkbox needs no `closest('[role="checkbox"]')` guard. The row stays a row and is not a tab stop. The compiler warns (`A11Y_PRESS_WITHOUT_KEYBOARD`) when a row it can read in full has a row press and no control.
  
  `TableRow` also forwards `ref`, and `TableRow` and `TableCell` now write `testID` and `data-*` props to their elements. A row's spread, such as `@hozo/ui`'s styled `TableRow` writes, now carries `onPress` as the row press. Before, the handler reached the `<tr>` or `<li>` as an unknown prop and never ran.

- [#2688](https://github.com/iray-tno/hozo/pull/2688) [`78171d1`](https://github.com/iray-tno/hozo/commit/78171d1ec6b07915a0332588a28cd26bfd4e070d) Thanks [@iray-tno](https://github.com/iray-tno)! - `View` takes `focusable` and `tabIndex` on the Web, as it already does on React Native, so a container that is not a control (a scrollable region a keyboard user has to reach) can be a tab stop. A `focusable` in a spread onto a compiled `View` becomes `tabIndex` too, instead of reaching the `<div>` as an attribute nothing reads.

### Patch Changes

- [#2701](https://github.com/iray-tno/hozo/pull/2701) [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ErrorBoundary` and `ErrorFallback` to `@hozo/ui`. A boundary given no `fallback` now shows a fallback drawn with your theme, with "Try again", announced to screen readers; `ErrorFallback` takes another `title`, `message`, `retryLabel` or extra `actions`, and its strings translate as `hozo.errorBoundary.*`. In every package, `onError` is now also called for errors caught by boundaries inside it, so one reporter at the root sees them all, and a reporter that throws no longer breaks the fallback. The bare fallback fits the space of what it replaces instead of centring itself, uses an `<h2>`, and takes focus only when focus was lost with the content. `describeError` is exported.

- [#2699](https://github.com/iray-tno/hozo/pull/2699) [`00cb911`](https://github.com/iray-tno/hozo/commit/00cb911fa5ebd621f618049a5874c17d4b568c4d) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ErrorBoundary`, exported from `@hozo/core` and from the leaf `@hozo/core/error-boundary`. It catches a render error below it and shows your `fallback`; if that throws too, or if you pass none, it shows a bare fallback built from the host alone (DOM on Web, React Native's own components on Native). That fallback survives a failure in Hozo itself. `resetKeys`, `onReset`, `onError`, `labels` and `details` are supported (decision 017).

- [#2595](https://github.com/iray-tno/hozo/pull/2595) [`90e359d`](https://github.com/iray-tno/hozo/commit/90e359d0d4b7f0004fef0bf23cf4cd62bdcd47df) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a `Link` inside text is now a nested `Text` with the link role instead of a `Pressable`. It wraps with the line, and both platforms list it as a link of that text. A nested `Text` has no hover or focus, so state styles are read at rest there (decision 016).

- [#2616](https://github.com/iray-tno/hozo/pull/2616) [`7e1d91f`](https://github.com/iray-tno/hozo/commit/7e1d91fc3acb60237c0306b1bc1c10da4921990d) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, the `onPress` event type of `Link` now includes `preventDefault()`. Calling it stops the link from opening, as it does on the Web. React Native's press event already had this method; only the type left it out.

- [#2689](https://github.com/iray-tno/hozo/pull/2689) [`8530eb8`](https://github.com/iray-tno/hozo/commit/8530eb8faa11a5b4937b04b10d62c2823d99f5e4) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `NumberInput`'s field offers a screen reader the `increment` and `decrement` actions, named like its buttons ("Increase Guests"), so the value can be stepped from the field itself. The Web `TextInput` now accepts `accessible`, `accessibilityActions` and `onAccessibilityAction` in its types and drops them, as the compiled one does, instead of writing them to the `<input>`.

- [#2698](https://github.com/iray-tno/hozo/pull/2698) [`ebaa600`](https://github.com/iray-tno/hozo/commit/ebaa6002252b0f7497c169e8df507b0b7ae5d1ed) Thanks [@iray-tno](https://github.com/iray-tno)! - A `ListItem` or `TableRow` whose spread holds both `onPress` and `onClick` now keeps `onClick` and warns once that `onPress` is unused, as the named pair already did. Before, the row press replaced the spread's `onClick` without a word.

- [#2682](https://github.com/iray-tno/hozo/pull/2682) [`a8cb00a`](https://github.com/iray-tno/hozo/commit/a8cb00a84315613a541f826b18762e6ae3b94907) Thanks [@iray-tno](https://github.com/iray-tno)! - Respect `cursorColor` and `selectionColor` on compiled Web text inputs, keeping authored styles and giving `cursorColor` precedence.

- [#2676](https://github.com/iray-tno/hozo/pull/2676) [`30f1b48`](https://github.com/iray-tno/hozo/commit/30f1b4815a86fd4c56782b3e9fa3f0caa30fb249) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, `accessible`, `accessibilityActions` and `onAccessibilityAction` no longer reach the DOM. They are React Native's own accessibility props, with no DOM equivalent; a compiled `<TextInput>` or `<View>` passed them through, so React wrote the actions array as an attribute and warned about the handler. A component written once for both platforms can now give a field custom actions without splitting into a `.native.tsx`.

- [#2679](https://github.com/iray-tno/hozo/pull/2679) [`3c73f23`](https://github.com/iray-tno/hozo/commit/3c73f23ed9911530d4b405f9e05579588212d897) Thanks [@iray-tno](https://github.com/iray-tno)! - A compiled primitive on the Web now treats React Native's touch and layout props the way the uncompiled one does. `hitSlop`, `android_ripple`, `collapsable`, `keyboardAppearance` and `placeholderTextColor` no longer reach the DOM as attributes nothing reads. A `TextInput`'s `accessibilityLabelledBy` becomes `aria-labelledby`, so the field keeps the label it points at.
- Updated dependencies [[`18d5892`](https://github.com/iray-tno/hozo/commit/18d5892052e56cc7aea6e1f9c50d8bd10542442e), [`24ece21`](https://github.com/iray-tno/hozo/commit/24ece21b069bff4b0814d1b2d71d32e37de2a7fa), [`df43b87`](https://github.com/iray-tno/hozo/commit/df43b872b16d5538915745dc87909ea2d0c87576), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`67b1b8d`](https://github.com/iray-tno/hozo/commit/67b1b8d25f7068f8cfb3c1479e95d228588044fc), [`fbf643c`](https://github.com/iray-tno/hozo/commit/fbf643c3b5226017d6f7d47ca884ae6e03652cba), [`7ec236a`](https://github.com/iray-tno/hozo/commit/7ec236a71f8e6255287ada27b656c3bc5690b42b), [`cd260f5`](https://github.com/iray-tno/hozo/commit/cd260f53623d6f05c6ba4cf719fc6726e38d7dd9), [`4e36be3`](https://github.com/iray-tno/hozo/commit/4e36be3602f7143a5912f5a5f060f1159deb09c7), [`729eeb2`](https://github.com/iray-tno/hozo/commit/729eeb2601cee0602bd38bb6ffef3705a681599c), [`734b074`](https://github.com/iray-tno/hozo/commit/734b0748f77c34b9b9ba6070a2123f9d98d5afc2), [`bc05915`](https://github.com/iray-tno/hozo/commit/bc05915fbe5d02ebe2f5e7617c51b0bec50eb94f)]:
  - @hozo/behaviors@0.8.0
  - @hozo/engine@0.8.0

## 0.7.0

### Patch Changes

- [#2552](https://github.com/iray-tno/hozo/pull/2552) [`10429e5`](https://github.com/iray-tno/hozo/commit/10429e5d7a77a20871d44ac083b0b4d7edcd2606) Thanks [@iray-tno](https://github.com/iray-tno)! - `View`, `Text` and `Image` from `@hozo/core` now take `accessibilityRole` in their Web types, which the compiler already accepted. On the Web, a role known only at runtime (`accessibilityRole={role}`, or one in a spread) now becomes `role`; it used to be copied onto the element as `accessibilityRole`.

- [#2518](https://github.com/iray-tno/hozo/pull/2518) [`6759f8f`](https://github.com/iray-tno/hozo/commit/6759f8f1affb9cb6f99c7843572f8233882ca6f9) Thanks [@iray-tno](https://github.com/iray-tno)! - `Button` on the Web now forwards `onPointerDown`, `aria-roledescription`, `aria-pressed` and `aria-current`, so a dnd-kit sortable handle (`{...attributes} {...listeners}`) announces as sortable and starts a pointer drag, and a list of selectable buttons can mark the open row with `aria-current`. The compiled element already kept them; the uncompiled `Button`, which a spread stays as, dropped them. React Native accepts and drops them, as it does `aria-controls`.

- [#2514](https://github.com/iray-tno/hozo/pull/2514) [`1a4ae8c`](https://github.com/iray-tno/hozo/commit/1a4ae8c36d07a60430b65a543583fb97d83327a2) Thanks [@iray-tno](https://github.com/iray-tno)! - `View`, `Text`, `Image`, the typography primitives (`Paragraph`, `Heading`, …) and the semantic primitives (`Section`, `List`, `ListItem`, …) now accept `data-*` attributes, as `Button` already did. The compiler already wrote them through to the element; TypeScript now accepts them, and the uncompiled components write them to the DOM as well. On Native they pass through to the host view as before.

- [#2481](https://github.com/iray-tno/hozo/pull/2481) [`9537e9f`](https://github.com/iray-tno/hozo/commit/9537e9fc50b274fdea963cf77156a81e69c13eb9) Thanks [@iray-tno](https://github.com/iray-tno)! - Preserve a Web TextInput's `id` when no `nativeID` is supplied, so labels from `Field` stay associated with their inputs and textareas.

- [#2552](https://github.com/iray-tno/hozo/pull/2552) [`fdbc72e`](https://github.com/iray-tno/hozo/commit/fdbc72ee173d418bcff8612fc776d13edfcc4c63) Thanks [@iray-tno](https://github.com/iray-tno)! - `numberOfLines` on a `Text` now cuts the text on the Web, up to 10 lines, and `selectable={false}` stops it being selected. Both used to be copied onto the `<span>`, where they did nothing. `ellipsizeMode` is no longer copied, and a value other than `tail` is reported, since the Web always cuts the end.
- Updated dependencies [[`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f)]:
  - @hozo/engine@0.7.0
  - @hozo/behaviors@0.7.0

## 0.6.0

### Minor Changes

- [#2312](https://github.com/iray-tno/hozo/pull/2312) [`ffba3d5`](https://github.com/iray-tno/hozo/commit/ffba3d5f258b839d78a704f53d608063f799d913) Thanks [@iray-tno](https://github.com/iray-tno)! - Evaluate parent-relative `%`-mixed `calc()`, `min()`, `max()`, and `clamp()` on React Native when the parent lives in the same component (`w`, `h`, `size`, `min/max-*`, `basis`, `m*`, `p*`, `top/right/bottom/left/inset*`, and `space-x`/`space-y`) via opt-in `HozoMeasuredParent` and `HozoParentSizeQuery`, subtracting resolved border and padding insets with zero wrapper Views and zero runtime cost when unused.

- [#2357](https://github.com/iray-tno/hozo/pull/2357) [`dd5e2b0`](https://github.com/iray-tno/hozo/commit/dd5e2b07654c656ec278c16cf7290e65df06471e) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower conditional `placeholder:text-*`, `placeholder-*`, `selection:bg-*`, and `caret-*` colour variants on React Native `TextInput` across breakpoints, environment queries, props, structural/container/peer guards, and focus states (`HozoTextInput` `hozoFieldColors`).

- [#2325](https://github.com/iray-tno/hozo/pull/2325) [`9aa5245`](https://github.com/iray-tno/hozo/commit/9aa52454f4332e93409bb6c4a9a7f658398cfad6) Thanks [@iray-tno](https://github.com/iray-tno)! - Support `%` and `%`-mixed `calc()` / `min()` / `max()` / `clamp()` grid row tracks on React Native when the grid container has a definite height (`h-*`, `h-screen`, `h-full`, `size-*`, `block-*`) by measuring its content-box height via `HozoMeasuredParent` and passing `containerHeight` into `HozoGrid`, while keeping auto-height `%` row tracks refused with an actionable diagnostic. Also supports plain `%` column tracks (`grid-cols-[30%_70%]`).

- [#2379](https://github.com/iray-tno/hozo/pull/2379) [`9fabdd4`](https://github.com/iray-tno/hozo/commit/9fabdd4c0c2b03e7612d26a5ea41890918dd4450) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `HozoInteractionQuery` and lower `group-hover:`, `group-focus:`, `group-active:`, and `group-focus-visible:` (including stacked variants, `backdrop:`, `placeholder:`/`caret-*`, class slots, and `group-*:*:`) on any descendant inside an interactive `.group` ancestor on React Native (`Pressable`, `Button`, `Link`, `TextInput`, `Dialog`, `Image`, `ScrollView`, animated views, and pattern hosts).

### Patch Changes

- [#2312](https://github.com/iray-tno/hozo/pull/2312) [`bace67a`](https://github.com/iray-tno/hozo/commit/bace67ab73e78d35dce0bf2e0a856f79e807d620) Thanks [@iray-tno](https://github.com/iray-tno)! - Support CSS math expressions (`calc()`, `min()`, `max()`, `clamp()`) for viewport units (`vw`/`vh`/`vmin`/`vmax`), `@container` units (`cqw`/`cqh`/`cqi`/`cqb`/`cqmin`/`cqmax`), and self-measured React Native boxes (`translate*`, `rounded*`, `gap*`, and `HozoGrid` column tracks) via opt-in `onLayout` without wrapper Views.

- [#2391](https://github.com/iray-tno/hozo/pull/2391) [`c511943`](https://github.com/iray-tno/hozo/commit/c511943cdde0aff8deb44af394b79ea88d99710a) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower Tailwind `first-letter:` inline typography, colour, background, decoration, and opacity utilities on React Native text primitives by splitting literal text at compile time into a nested `<Text>` span (and using `HozoFirstLetter` for dynamic children), while continuing to refuse non-inline box/layout properties.

- [#2332](https://github.com/iray-tno/hozo/pull/2332) [`4d7cd69`](https://github.com/iray-tno/hozo/commit/4d7cd69db6a3cd7aca172c6abfb57aa5272298d9) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower `focus-within:`, `has-[:focus]:`, `has-[:focus-visible]:`, `has-[:hover]:`, `has-[:active]:`, `has-hover:`, `has-focus:`, `has-focus-visible:`, and `has-pressed:` (and their negations) on React Native via zero-host-View opt-in `HozoSubtreeScope` and `HozoSubtreeBoundary`.

- [#2391](https://github.com/iray-tno/hozo/pull/2391) [`4793350`](https://github.com/iray-tno/hozo/commit/479335089239cb0eb5f6a7814f490af06ca1bc2e) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower Tailwind `required:`, `optional:`, `invalid:`, `valid:`, `user-invalid:`, and `user-valid:` variants on `<TextInput>` on React Native, modelling `required` on `TextInput` (stripped on Native, emitted on Web) and tracking `touched` interaction state on `HozoTextInput`.

- [#2332](https://github.com/iray-tno/hozo/pull/2332) [`09f13ad`](https://github.com/iray-tno/hozo/commit/09f13ad2eddfbd1d76a79533f67057df6cff5569) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower same-component `peer-*` sibling variants (`peer-aria-*`, `peer-disabled`/`peer-enabled`, `peer-data-*`, `peer-rtl`/`peer-ltr`, `peer-first`/`last`/`odd`/`even`/`only`/`nth-*`, `peer-read-only`/`peer-placeholder-shown`, interactive `peer-hover`/`peer-focus`/`peer-focus-visible`/`peer-pressed`, and negated `not-peer-*`/`peer-not-*`) on React Native via zero-host-View opt-in `HozoPeerScope` and `HozoPeerQuery`.

- [#2284](https://github.com/iray-tno/hozo/pull/2284) [`ec0aa3f`](https://github.com/iray-tno/hozo/commit/ec0aa3f460ce508b34d8dfb5429ebe1b0a2c17de) Thanks [@iray-tno](https://github.com/iray-tno)! - Fix React Native `HozoPressable` transitions (`TransitionPressable`) leaving `backgroundColor`, `opacity`, and `transform` stuck at their initial mount values when a prop or theme change (such as toggling `disabled` or switching colour scheme) updates the resolved style without a pointer or focus event.

- [#2410](https://github.com/iray-tno/hozo/pull/2410) [`514676d`](https://github.com/iray-tno/hozo/commit/514676d9447bf70a5089137bb7f80d9faac71598) Thanks [@iray-tno](https://github.com/iray-tno)! - Stop bundling Native descendant interaction counters when no subtree query uses them. Focus and hover reporting still work within a query scope.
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

- [#2051](https://github.com/iray-tno/hozo/pull/2051) [`9a5c4ac`](https://github.com/iray-tno/hozo/commit/9a5c4ac57fdc996649a323c72b4be55aeb221cd7) Thanks [@iray-tno](https://github.com/iray-tno)! - On Native, text classes on a container now reach a `Text` the compiler cannot see: one rendered by a component from another file, passed in as `children`, or returned by an expression. `<View className="text-red-500 text-lg"><Label /></View>` colours and sizes `Label`'s text, as it does on the Web. Before, React Native's `Text` inherited only from an enclosing `Text`, so the classes stopped at the component boundary and nothing reported it.
  
  Where the compiler can see the `Text`, nothing changes: the classes are still copied onto it. Only what it cannot see is read at run time. An outermost `Text` that does not set all of colour, size, weight, line height, letter spacing, alignment and transform reads the rest from the nearest container. A container whose children include one it cannot see wraps them in a scope that renders no host. See [decision 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md).
  
  To keep the previous behaviour, pass `nativeTextInheritance: 'compiled'` to `withHozo`.

- [#2059](https://github.com/iray-tno/hozo/pull/2059) [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe) Thanks [@iray-tno](https://github.com/iray-tno)! - RFC 006's whole-component Native text inheritance route is removed, now that [decision 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md) is the default. The internal `textInheritance` and `textStatic` compile options are gone. So are the generated components that only that route emitted: `HozoInheritedText`, `HozoInheritedView`, `HozoInheritedRelativeText`, `HozoInheritedPressable` and `HozoInheritedLabel`, with their `@hozo/core/generated/*` and `@hozo/primitives/generated/*` entries. Compiled output never referred to them unless the internal option was set. Native Chip's internal `hozoInheritedLabel` and `hozoInheritedText` props are gone too, along with the colour-motion field of the inheritance protocol, which only RFC 006's pressable published.

### Patch Changes

- [#1760](https://github.com/iray-tno/hozo/pull/1760) [`e5c848d`](https://github.com/iray-tno/hozo/commit/e5c848de8f4ff732fc7fc4a2d343e34938df1800) Thanks [@iray-tno](https://github.com/iray-tno)! - `Button` takes `accessibilityState` and `aria-controls`, so a menu or disclosure trigger can say whether what it opens is open and which element that is. On the Web they become `aria-expanded` and its kin and `aria-controls`, compiled or not, named or spread. On React Native `accessibilityState` reaches the Pressable and `aria-controls` is dropped. `accessibilityState.disabled` disables the button as the `disabled` prop does.

- [#1684](https://github.com/iray-tno/hozo/pull/1684) [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b) Thanks [@iray-tno](https://github.com/iray-tno)! - `Image` declares `width`, `height`, `loading`, `decoding` and `fetchPriority`. The uncompiled Web `Image` now forwards them to the `<img>`, as compiled output already did, so a server-rendered page reserves the image's box and lazy-loads it with or without the compiler ([#1674](https://github.com/iray-tno/hozo/issues/1674)). On React Native, `width` and `height` are React Native's own props, and the three loading hints type-check but are ignored.

- [#2158](https://github.com/iray-tno/hozo/pull/2158) [`b4bc0e3`](https://github.com/iray-tno/hozo/commit/b4bc0e3bec63c02a0d97b55b256714985385372f) Thanks [@iray-tno](https://github.com/iray-tno)! - `group-hover:`, `group-focus:`, `group-focus-visible:` and `group-pressed:` now work on a `View` inside a `Pressable`, `Button` or `Link` on React Native, as they already did on a `Text`. Before, a `group` card could restyle its label but not the box beside it, and the build refused the View with a message saying nothing above it was a Pressable. A `group-*:` the Pressable does not hand down, such as `group-aria-checked:`, is still refused, now with a message that says which state is missing instead of claiming there is no Pressable.
- Updated dependencies [[`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e), [`ba5beaf`](https://github.com/iray-tno/hozo/commit/ba5beaf2fbaff50a5b6bb1595ee156cae9dd5a1c), [`43d6add`](https://github.com/iray-tno/hozo/commit/43d6add1b83dce0acda189ce9a1b610fb4a9d70d), [`0001fc4`](https://github.com/iray-tno/hozo/commit/0001fc442e38955770974fb5377002e4deb4b95f), [`ed04074`](https://github.com/iray-tno/hozo/commit/ed04074de82890b87590afb537a0bea99b2751a7), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`052b447`](https://github.com/iray-tno/hozo/commit/052b447351a669a12c5b8ced61bef5d07dc8a604), [`43680e3`](https://github.com/iray-tno/hozo/commit/43680e3643ba9f3f6e01f5c7aa885feb8e5c7b04), [`35cc5c3`](https://github.com/iray-tno/hozo/commit/35cc5c31ce90497de9a6f345e884af2d20a6bc60), [`5c823ee`](https://github.com/iray-tno/hozo/commit/5c823ee87f1996f7011290af68702ef7f19e5388), [`70643e9`](https://github.com/iray-tno/hozo/commit/70643e959d229a75fcdbd1316f9a972efb4a2622), [`3a3a8d5`](https://github.com/iray-tno/hozo/commit/3a3a8d52d64d0d580d9afaa298977c5c33f295f2), [`45eda5b`](https://github.com/iray-tno/hozo/commit/45eda5b451bdf1449c7c16172c03b2a9e743aaa6), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`4f62450`](https://github.com/iray-tno/hozo/commit/4f624503a4fb9f4af6f699f7d2deb55b69a72c36), [`ddd7c73`](https://github.com/iray-tno/hozo/commit/ddd7c73d09768ad8fbcf55c40859729b7271ea1a), [`2d28017`](https://github.com/iray-tno/hozo/commit/2d2801735d14c61193610e74bc6178f15b79d07e), [`cabc969`](https://github.com/iray-tno/hozo/commit/cabc9695ae805afa2c690aebcad5657f76f95eac), [`3f1754a`](https://github.com/iray-tno/hozo/commit/3f1754a523e62dc44ccc3da7294e9510e5203302), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/engine@0.5.0
  - @hozo/behaviors@0.5.0

## 0.4.0

### Minor Changes

- [#1462](https://github.com/iray-tno/hozo/pull/1462) [`b0c6f22`](https://github.com/iray-tno/hozo/commit/b0c6f220c74d8a5c5a0c13bcf5fc9f8b97a25419) Thanks [@iray-tno](https://github.com/iray-tno)! - `HozoAnimated` can animate position and size (`start`, `end`, `top`, `left`, `width`, `height` and the rest) between numbers, when its transition spec names them in the new `properties` list (`inset-inline-start`, `width`, `all`, ...). Without `properties` nothing new animates.

- [#1462](https://github.com/iray-tno/hozo/pull/1462) [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1) Thanks [@iray-tno](https://github.com/iray-tno)! - `HozoAnimated` and `PresenceContext` move from `@hozo/primitives` to `@hozo/engine` (`@hozo/engine/generated/animated`), so `@hozo/patterns` can run them. `@hozo/primitives/generated/animated` is gone; compiled output imports them through `@hozo/core/generated/animated` as before.

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

### Patch Changes

- [#1099](https://github.com/iray-tno/hozo/pull/1099) [`d7dd5b9`](https://github.com/iray-tno/hozo/commit/d7dd5b9d91a77c6cf647ba2de6fb321f8e558613) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Button` whose props reach it through a rest spread (`function B({ href, ...rest }) { return <Button {...rest} /> }`) works again on the Web. Since the compiler started deciding such a Button's element at build time, the spread reached the `<button>` or `<a>` raw, so `onPress` never became `onClick` and clicking an `@hozo/ui` Button did nothing. The spread now goes through the same translation as the uncompiled `Button`: `onPress`, `accessibilityLabel`, `accessibilityHint`, `testID`, `nativeID`, `disabled` and `data-*`. On an anchor, a press is still suppressed while disabled.

- [#1148](https://github.com/iray-tno/hozo/pull/1148) [`27536fc`](https://github.com/iray-tno/hozo/commit/27536fc602947b8928df7fa4d8940363fc0e3a67) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web a `Button` forwards `tabIndex`, so a `Button` in a `Toolbar` takes the roving tab stop the toolbar hands it, and the toolbar is one tab stop. Before this, every item stayed in the tab order. On a link that is disabled, the tab stop is still `-1`.

- [#1142](https://github.com/iray-tno/hozo/pull/1142) [`99892e2`](https://github.com/iray-tno/hozo/commit/99892e25f536991e2966aa60769bd7155d5d8336) Thanks [@iray-tno](https://github.com/iray-tno)! - A `Button` forwards what a wrapper needs to make it a trigger. That means `Tooltip` now opens around a `Button`, including `@hozo/ui`'s, whether it is compiled or not.
  
  - On the Web: `ref`, `onFocus`, `onBlur`, `onKeyDown`, `onPointerEnter`, `onPointerLeave` and `aria-describedby`.
  - On React Native: `ref`, `onFocus`, `onBlur`, `onHoverIn`, `onHoverOut` and `onLongPress`.
  
  Before this, the uncompiled `Button` and the translation of a spread onto a compiled one both dropped these props. Other props it does not name are still not forwarded.

- [#1384](https://github.com/iray-tno/hozo/pull/1384) [`1b54676`](https://github.com/iray-tno/hozo/commit/1b54676fbc476f848d2e834a9443fde0bf888ce9) Thanks [@iray-tno](https://github.com/iray-tno)! - A windowed `CodeBlock` now windows on the Web too: only the lines near the visible ones are mounted, the rest are held as space, and an unwrapped block keeps its scrolling width with a hidden copy of the widest line. The lines stay one `<pre><code>`.

- [#1213](https://github.com/iray-tno/hozo/pull/1213) [`ffd5b6b`](https://github.com/iray-tno/hozo/commit/ffd5b6bbb0021d512d416fc5d8ae7441cc18c463) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a server-rendered `Image` whose `src` has already failed before hydration (`complete && naturalWidth === 0` when the ref attaches) now falls back to `defaultSource`, both directly and through a compiled spread.

- [#1039](https://github.com/iray-tno/hozo/pull/1039) [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb) Thanks [@iray-tno](https://github.com/iray-tno)! - A Text nested in `@hozo/ui`'s `Checkbox` or `Switch` label now takes their `hover:`, `active:` and `focus-visible:` text classes on Native. `@hozo/patterns`' pressable provides its state through `HozoInteractionContext`, now in `@hozo/behaviors/pressable-interaction` and shared with `@hozo/primitives`, so the `HozoText` a caller's Text compiles to reads it.

- [#1155](https://github.com/iray-tno/hozo/pull/1155) [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a spread onto a compiled `View`, `Text` or `Image` keeps the props that need the element.
  
  - **`onLayout`** is called on mount and when the layout changes, as it is uncompiled. It is not called again on a re-render.
  - **The responder props** (`onStartShouldSetResponder`, `onResponderGrant`, `onResponderMove`, …) claim and release the pointer on a `View`.
  - **An `Image` whose `src` fails to load falls back to `defaultSource`.**
  
  Before this, these reached the DOM raw and did nothing. The spread's translation now adds a callback ref when the spread carries one of them. `@hozo/engine` exports `createSpreadResponder` for it: the responder without a hook.

- [#1119](https://github.com/iray-tno/hozo/pull/1119) [`242253d`](https://github.com/iray-tno/hozo/commit/242253da3910698e0838d74cbc9d51e1ca5995d6) Thanks [@iray-tno](https://github.com/iray-tno)! - A `TextInput` whose props reach it through a spread (`function F(props) { return <TextInput {...props} /> }`) works on the Web. The spread reached the `<input>` or `<textarea>` raw, so `onChangeText` was never called and a controlled `@hozo/ui` `Input` could not be typed into. The spread now goes through the same translation as the uncompiled `TextInput`: `onChangeText`, `onSubmitEditing`, `editable`, `keyboardType`, `secureTextEntry`, `returnKeyType`, `autoCorrect`, the `accessibility*` props, `testID` and `nativeID`. A named `onChangeText` that is `undefined` no longer throws when the field is typed into.

- [#1124](https://github.com/iray-tno/hozo/pull/1124) [`e7d97e9`](https://github.com/iray-tno/hozo/commit/e7d97e981615355534d0ea20c4a70410556cbda4) Thanks [@iray-tno](https://github.com/iray-tno)! - A `View`, `Text`, `Image` or document primitive whose props reach it through a spread (`function Box(props) { return <View {...props} /> }`) keeps them on the Web. The spread reached the element raw, so `accessibilityLabel`, `accessibilityHint`, `testID`, `nativeID`, `pointerEvents`, `accessibilityState`, `accessibilityValue` and `accessibilityLiveRegion` became unknown attributes, and the element lost its accessible name. The spread now goes through the same translation as the uncompiled primitive. On an `Image` it also resolves an object or list `src` and uses the accessibility label as `alt`.
- Updated dependencies [[`4270a72`](https://github.com/iray-tno/hozo/commit/4270a727b14605d7ff5c9831238e60cb518e3ed6), [`1c052da`](https://github.com/iray-tno/hozo/commit/1c052dad66426e8a4acd462c776f161249330c35), [`480e00a`](https://github.com/iray-tno/hozo/commit/480e00a0d6e165b92beb8dbf9310710fcceb7fd1), [`fac2f53`](https://github.com/iray-tno/hozo/commit/fac2f53a7636c7373cf22c4d49fcf5a137bb08ec), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`e4734c8`](https://github.com/iray-tno/hozo/commit/e4734c832c6469edc4ba88a7e09209b2b2ccd29b), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`d5a1a1e`](https://github.com/iray-tno/hozo/commit/d5a1a1ee6a55dd50c6c2f91289a11a8665dd9d74), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`5cbbb5d`](https://github.com/iray-tno/hozo/commit/5cbbb5de2ba68dd8e44c1939535a84f5325bb950), [`cf7773e`](https://github.com/iray-tno/hozo/commit/cf7773edcfd5f9d9cb42e35489ce1b15e35312bb), [`c4696a4`](https://github.com/iray-tno/hozo/commit/c4696a4660ceb546fc9e29bc18d1fe73979681e5), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`c9a3b4d`](https://github.com/iray-tno/hozo/commit/c9a3b4d61541024c66165c91a4b7e2a75c9a203c), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b), [`37a9151`](https://github.com/iray-tno/hozo/commit/37a915152634d8e25dfa9b2958661d4bc8f0a134)]:
  - @hozo/behaviors@0.4.0
  - @hozo/engine@0.4.0

## 0.3.0

### Minor Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Compile project-defined Tailwind animations and their keyframes for both backends, including keyframes needed by dynamic class candidates. StyleX conditions inside property values now reach the shared condition model.
  
  Extend Native negated conditions across supported environment, breakpoint, pixel-width, container, prop, sibling and interaction predicates. Link states use the existing interaction owner, descendant focus-visible follows that owner, and independent transform resets and runtime-state transform families compose without losing their other transform entries. Unsupported predicates are still diagnosed, not assumed false.
  
  Respect project radius tokens and built-in radius overrides, discover runtime candidates in quoted class arrays, and preserve separate Native style keys for ternary branches. Caller classes override a component's resting look while explicit state classes retain their precedence. On Web, fallback candidate rules stay below authored Tailwind utilities, and conditional class selection reaches elements that remain components.
  
  Native line-breaking utilities that cannot be represented now warn instead of failing the build. This does not implement Android/CJK line-break controls that React Native does not expose.

### Patch Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Uncompiled View, Text and Image forward refs to their platform hosts. Container measurement preserves the host instead of replacing it, and Web View layout defaults agree between compiled output and fallback components.
  
  An uncompiled Svg now uses its accessibility label as its name, as the compiled path already did. Web controls, including generated Canvas controls and form/pattern actions, show the shared clickable cursor without giving disabled controls an active pointer.

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Resolve Native pattern class-name slots through the project's runtime class resolver. Pattern controls now share the primitive interaction engine and deliver hover, focus, focus-visible and pressed facts to their actual owners instead of reporting pressed alone.
  
  Static interaction styles are additionally wired for Chip, ColorPicker swatches, Pagination page controls and CommandPalette pointer-state item slots. Selection slots and nested controls retain their own ownership: a remove button does not inherit its row's focus, and a command item does not borrow the input's focus. Other static state slots and semantic predicates remain subject to their existing diagnostics.
  
  Styled Button receives a pressed look; Checkbox and Switch indicators are real elements on both platforms rather than Native-invisible pseudo-elements. Non-transition Native Pressables and their Text children no longer allocate animation values/listeners. Interaction ownership remains mounted when transitions are added or removed. This removes idle animation work, not every initial-mount cost or every platform delivery difference; measured list mount/update tradeoffs remain tracked separately.
- Updated dependencies [[`80f2686`](https://github.com/iray-tno/hozo/commit/80f2686ace0922e27502695d0b88c1dba2e08be0), [`adfe1fd`](https://github.com/iray-tno/hozo/commit/adfe1fd914d60effc27677efdaee6edf19feaf6b), [`496f1b7`](https://github.com/iray-tno/hozo/commit/496f1b75e06bc5f5b079870ce566754e7161c21a), [`ad1ad0b`](https://github.com/iray-tno/hozo/commit/ad1ad0b355c6ecae07372f44a65aed279e539e22), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`70cc763`](https://github.com/iray-tno/hozo/commit/70cc763166d3f3aa04c466c5a12e7a8a4dba0a0f), [`9a33076`](https://github.com/iray-tno/hozo/commit/9a3307689c1a37847d45bea9083cee1f63c7edba), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`030d179`](https://github.com/iray-tno/hozo/commit/030d1791515ef5523560c38c1788e4b23f6bfd92)]:
  - @hozo/behaviors@0.3.0
  - @hozo/engine@0.3.0

## 0.2.0

- Add `Presence` to retain a child through exit animation and expose `data-state="closed"`.
- Use React 19 ref props for Web components without forwardRef casts, repair Pressable ref forwarding and preserve existing author-facing ref usage.
- Integrate the compiled Native entrance/exit/keyframe path while keeping animated Text as a Text host.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/engine@0.2.0
  - @hozo/behaviors@0.2.0
