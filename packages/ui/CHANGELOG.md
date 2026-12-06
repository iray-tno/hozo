# @hozo/ui

## 0.8.0

### Minor Changes

- [#2582](https://github.com/iray-tno/hozo/pull/2582) [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020) Thanks [@iray-tno](https://github.com/iray-tno)! - Add optional `detail?: string` to `HozoCommand` (announced with the command label, excluded from ranking) and a matching `detailClassName` / `detailStyle` slot on `CommandPalette` across Web, Native, compiler style-slots lowering, and `@hozo/ui`.

- [#2575](https://github.com/iray-tno/hozo/pull/2575) [`f002c79`](https://github.com/iray-tno/hozo/commit/f002c7984f5e769001aefeb04bb16d8ff98ba803) Thanks [@iray-tno](https://github.com/iray-tno)! - Export machine-readable component and theme token specifications at `@hozo/ui/spec.json`, and include `Markdown` (`@hozo/ui/markdown`) and semantic tokens in `COMPONENTS.md`.

### Patch Changes

- [#2570](https://github.com/iray-tno/hozo/pull/2570) [`75e1d13`](https://github.com/iray-tno/hozo/commit/75e1d1351a6bea6af62138d50e79e99efdfefaa8) Thanks [@iray-tno](https://github.com/iray-tno)! - `Markdown`'s paragraphs and list markers take their size and colour from the class on `Markdown`, so `className="text-sm text-hozo-text-subtle"` styles the whole text. A line break inside a paragraph now shows as a space on React Native, as it does on the Web, instead of breaking the line.

- [#2567](https://github.com/iray-tno/hozo/pull/2567) [`2709bf6`](https://github.com/iray-tno/hozo/commit/2709bf635bc44544a63e1a4ce6914742de76bb63) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Markdown`, imported from `@hozo/ui/markdown`. It draws Markdown that arrives while the app runs, such as an agent's reply, with Hozo components, the same on the Web and React Native. It supports headings, emphasis, strikethrough, inline code, lists (including task lists), quotes, rules and fenced code. Text cut off partway, as a stream delivers it, renders as far as it has arrived. Raw HTML is dropped, images show their alternative text, and links show their text without navigating yet. The parser (marked's lexer, about 17 KB gzipped) is bundled only by apps that import this entry point.
- Updated dependencies [[`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020)]:
  - @hozo/patterns@0.8.0
  - @hozo/core@0.8.0
  - @hozo/form@0.8.0
  - @hozo/primitives@0.8.0
  - @hozo/typography@0.8.0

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
