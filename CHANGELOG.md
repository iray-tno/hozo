# Hozo changelog

## 0.13.0

Hozo 0.13.0 draws much more of a React Native screen the way the Web draws it: text and children that used to disappear, a caller's text classes, and the breakpoints and sizes of your own theme. `@hozo/ui` gains six larger components, including `DataGrid`, `CodeDiff` and `ImageAnnotator`.

### Upgrading from 0.12

- **Update every `@hozo/*` package together.** The manifests in the new packages hold an entry an older `@hozo/compiler` rejects, and the output of the new compiler needs the new `@hozo/core`, `@hozo/primitives` and `@hozo/patterns`.
- **Breaking: `@hozo/migration-audit` is part of `@hozo/cli`, and three old commands are gone.** Use `hozo dry-fit` for `hozo-migration-audit`, `hozo manifest` for `hozo-manifest`, and `hozo links` for `hozo-links`; options, output files and JSON are the same. Install `@hozo/cli`, and remove `@hozo/migration-audit` from `package.json`. If you imported `measureRealApp`, `compareReports` or `runCli`, run `hozo dry-fit --format json` and read its report.
- **Breaking: `useHozoMessage()` and `englishHozoMessage` take `HozoBaseMessageKey`.** This matters only if you keep a key in a variable typed `HozoMessageKey` and pass it to one of them.
- **On React Native, wrap the app in `PortalProvider` from `@hozo/behaviors`.** With it, `Combobox`'s list floats over the page and toasts stand at the bottom of the screen. A `Modal` of your own needs one inside it. The Expo template has it in place.
- **A theme that changes `--breakpoint-*` or `--container-*` now has its way.** `md:`, `container`, `max-w-md`, `@md:` and the like used Tailwind's own sizes, with no warning. Look over the layouts of a project that sets them.
- **On React Native, text takes more of the classes passed to it.** A text class on a `Button`, `Checkbox`, `Switch`, `Alert` or a `View` of yours reaches every `Text` inside, and a caller's wins over the component's own. Where one was ignored, the colour can change.
- **On React Native, `space-x-*` and `space-y-*` are the parent's `gap` where they can be.** A margin a child sets for itself is now added to the spacing instead of being replaced by it.

### New components

- `DataGrid` edits a table in place, with undo, and copy and paste with a spreadsheet. It keeps the cell you are in when rows are added or moved while you type.
- `CodeDiff` shows a diff, unified or side by side.
- `ImageAnnotator` puts pins and regions on an image.
- `TraceWaterfall` draws the spans of a trace on a timeline.
- `AudioWaveform` draws the peaks of a recording, with a playhead, a range and markers.
- `ResourceScheduler` shows bookings by resource, where they overlap, and what is free.
- All six work on the Web and React Native, and take their words from `HozoI18nProvider`. An app loads the English only of the components it draws.

### React Native: text and children

- `<Button>{label}</Button>` and `<View>{count}</View>` draw their text. So do several children side by side, a fragment, a number, and text that arrives through a spread, in `Alert`, `Checkbox`, `Switch`, `Menu`, `RadioGroup` and the others.
- A component that spreads its props, `const Stack = (props) => <View {...props} className="space-y-2" />`, keeps its children and draws the `className` its caller passes.
- A prop written after a spread wins: in `<Button {...rest} onPress={submit}>`, the `onPress` inside `rest` used to run.
- `grid`, `space-*` and `divide-*` count what is inside a fragment.

### React Native: components

- `BottomSheet` and `Drawer` slide in over a scrim that fades, and leave the way they came. A `BottomSheet` with several stops can be dragged again.
- `Combobox` opens with every option when its field is touched, and says when nothing matches, on the Web too.
- `NativeSelect` shows its choices on Android in a sheet at the bottom of the screen.
- A long `Menu` or `ContextMenu` scrolls, and `CommandPalette` stays above the keyboard.
- A text field keeps its padding when it is focused on Android, `Carousel` keeps its dots in view, and `Drawer` shows no line along its edge.
- An `Accordion` that animates no longer flickers, or opens to an empty box.
- On Android, a `Map` with nothing left to fetch no longer stays blank, and a paused `Video` no longer loses its first frame after `seekTo`.
- On Android with a hardware keyboard, Alt+Up and Alt+Down move a row of a `SortableList`, and Up and Down change a `Slider`, once you register the optional `@hozo/native`. See [its README](packages/native/README.md#focused-arrow-keys).
- TalkBack says the new time when a step button of a `TimePicker` changes it.

### Classes

- A breakpoint or size your theme adds is compiled, such as `3xl:`, `max-w-page` and `@page:p-4`.
- `max-w-prose` and sizes in `ch` are drawn on React Native, as an estimate from the font size. A hint says which width was used.
- `flex-grow`, `flex-shrink-0`, `break-words` and the other older names Tailwind 4 still compiles are read. React Native dropped them without a word.
- `cn('@md:p-4')` and `@container` in a string resolved at run time get their CSS on the Web.
- On the Web, a class your theme does not define stays on the element when it is written in an expression, so your own CSS for it applies.

### Tools

- `hozo a11y-report` turns a saved `hozo dry-fit` or `hozo square` report into an accessibility review, with the WCAG questions a person still has to answer.
- `@hozo/ui` warns in development when no Hozo build compiled it. It used to draw with no styles and no message.
- `BarChart` of `@hozo/a2ui` can let the reader choose a bar and see its detail, and send the choice to the agent.
- `Slider` takes `keyStep`, and `Checkbox` takes `ref` and `tabIndex`.

## 0.12.0

In Hozo 0.12.0, a class you pass to an `@hozo/ui` component wins over the component's own look, on the Web and on React Native. `npm create hozo@latest` starts a new app, and controls stay visible in a Windows contrast theme. Public npm packages and Rust library crates still release together.

### Upgrading from 0.11

- **Breaking: update every `@hozo/*` package together.** An older `@hozo/compiler` rejects the new `@hozo/patterns` and `@hozo/form` manifests as invalid, and the output of the new compiler needs the new `@hozo/core`.
- **A class that did nothing can start to apply.** `<Alert className="bg-amber-500">` kept the component's own background, while `bg-zinc-500` changed it. Both work now. If something looks different after the upgrade, look for a class you pass to that component and remove it if you did not want it.
- **On React Native, a text class you pass to a `Button`, a link or your own component around a `Pressable` reaches the label,** as on the Web. `text-black` on a `Button` was ignored there.
- **In `Pagination`, `Stepper` and other widgets from `@hozo/patterns`, a plain item class no longer hides a state on the Web.** `itemClassName` recolours ordinary items, and a disabled or current item keeps its look. Pass `disabledItemClassName`, `currentItemClassName` and the like to change that look.
- **The compiler warns about more text that is hard to read.** It follows a background from a parent element, checks light and dark separately, and sees into `@hozo/ui` components such as `Card` and `Dialog`. These are warnings, so a build that passed still passes.
- **On the Web, `ThreeCanvas` with `frameloop="always"` stops drawing while it is off screen or the page is hidden.** The time away is not counted in `elapsed`.

### Starting an app

- `npm create hozo@latest` copies one of seven templates: Vite, Expo, Next.js, Astro, TanStack Start, a dashboard and A2UI. It asks what it needs, or takes `--template` and `--yes` in a script.
- `hozo add screen/sign-in`, `screen/settings` and `screen/search-list` preview a whole screen for the Web and React Native, and copy it into your app with `--write`. Running it again keeps your edits.
- Each package's README says whether the package is stable, experimental or internal. The [Packages](https://iray-tno.github.io/hozo/docs/reference/packages/) page explains what each level promises.

### Classes

- A class you pass for a state, such as `disabled:bg-emerald-200` on a `Button`, wins over the component's look for that state on React Native too. A class without a state still loses to it, so a disabled button keeps looking disabled.
- The same order holds for a wrapper of your own that joins its classes and its caller's with `cx(own, className)`.
- A colour in brackets is the colour of a shadow: `shadow-lg shadow-[#f00]`. The shadow used to disappear.
- A drop shadow stays when another class or condition writes a filter, as in `drop-shadow-lg hover:sepia`. On React Native, a drop shadow with a colour no longer breaks the build.
- `shadow-inherit`, and `-inherit` on a ring, gradient or mask, takes the parent's colour on the Web. It used to remove the effect.
- A ring, shadow or gradient in a theme colour takes its dark value in the dark.
- `*:` and `**:` work in a class string that reaches an element at run time.
- A condition in `className` runs once, and only when its branch is taken. A nested one could throw on the Web.

### Components

- In a Windows contrast theme, chosen, switched-on, disabled and current states can be seen, and so can buttons, badges, separators and spinners. The ordinary look does not change.
- An item that is both chosen and disabled can be read, and looks disabled, in `Tabs`, `Listbox`, `Select`, `Calendar` and others.
- A `Chip` with a remove button shows when it is chosen or disabled.
- The current dot of `Carousel`, a `danger` toast and a `FileDropzone` with a file over it have their own colours again on the Web.
- The buttons of `Carousel` at either end, and of `AlertDialog` while it waits, look disabled on the Web.
- `Combobox` and `Listbox` with `multiple` type-check under TypeScript 5 and 6.
- `InputGroup` of `@hozo/form` takes a class string, with `disabled:`, `data-[hozo-invalid]:` and `data-[hozo-focused]:` for its states.
- `accessibilityLanguage` sets `lang` on the Web.
- `useReducedMotion()` is exported from `@hozo/core` and `@hozo/behaviors`.

### Tools

- A crash in the compiler is an error that names the file. It used to end the build or the dev server.
- A `View` that only stops a click from propagating no longer gets warnings about a missing keyboard handler.
- `ThreeCanvas` no longer searches the scene on every pointer move when nothing listens for the result.

## 0.11.0

Hozo 0.11.0 adds classes for one platform (`ios:`, `android:`, `native:`, `web:`) and for the safe area (`pt-safe`), seven components to `@hozo/ui`, and A2UI's own Basic Catalog. On React Native, `Button` and `Link` lay out `flex` in a row as a browser does, which can change how an existing app looks. Public npm packages and Rust library crates still release together.

### Upgrading from 0.10

- **Update every `@hozo/*` package together.** The manifests in the new `@hozo/form` and `@hozo/ui` hold entries an older `@hozo/compiler` refuses as invalid.
- **On React Native, `flex` and `inline-flex` on a `Button` or `Link` make a row.** An icon used to stand above its label. Add `flex-col` to keep a column; it means the same on both platforms. `Pressable` and the other boxes are still columns.
- **On React Native, `Button`, `Badge`, `Chip`, `SegmentedControl` and other `inline-flex` components become as wide as a plain column,** as on the Web, and sit in the centre inside `items-center`. Add `self-start` to keep one at its own width.
- **On the Web, `Canvas` draws a ring around the shape the keyboard has reached.** If your app already marks that shape from `onActiveChange`, turn the ring off with `focusRing={false}`.
- **`ios:`, `android:`, `native:` and `web:` now have a meaning.** They did nothing before. A `@custom-variant` of your own under one of these names gets Hozo's meaning on the elements Hozo compiles.
- **A2UI: if you read a component's checks from Hozo's schemas, the name is now `@checks`.** Messages with `checks` are still accepted. `A2uiAction` is now a union of `event` and `functionCall`, and `CheckRule.message` is optional.
- **The compiler warns about more accessibility mistakes,** such as misspelled `aria-*` names, invalid literal values, blank labels, and a label that leaves out the visible text. These are warnings, so a build that passed still passes.

### Classes

- `p-4 ios:pt-6 web:max-w-xl` works, with the names NativeWind uses. A platform variant stacks with other variants, takes `not-`, and wins over the same class without one. A class for another platform is left out of the build and causes no warning there.
- `p-safe`, `pb-safe-or-4`, `bottom-safe-offset-2` and the rest use the safe-area insets on both platforms, for padding, margin and offsets. `ps-safe` and `pe-safe` follow the direction of the text, and `h-screen-safe` is the screen without its insets. On React Native they need `react-native-safe-area-context`.
- A theme that points at variables in `:root` and `.dark`, as shadcn/ui's does, works on React Native.
- Tailwind's `--spacing()`, `--alpha()` and `--theme()` work inside brackets. Beside `@tailwindcss/vite`, `p-[--spacing(4)]` used to stop the build.

### Components

- `@hozo/ui` gains `AlertDialog`, `Select`, `CheckboxGroup`, `InputGroup`, `PasswordInput`, `SearchInput`, `WindowedTable`, and sortable, selectable `Table` rows.
- `Combobox` takes `multiple`. `Alert` takes a `title`, an `action` and a dismiss button. `SortableList` draws only the rows in view when given a `rowHeight`.
- `Markdown` draws tables. `Table`'s `scrollable` works on the Web.
- `Form` moves focus to the first error on the submission that reveals it, on the Web. It used to wait for the second press.
- On the Web, the Enter that accepts a Japanese, Chinese or Korean conversion no longer submits a `TextInput`.
- A vertical `Separator` is as tall as its row.
- A chart's time axis can count in steps of two weeks, and a table shown with `showTable` has room between its columns.

### React Native

- A `Canvas` no longer stays blank, or keeps an old drawing, when its scene changes while Skia is drawing.
- A `Table` in `@hozo/ui` is a real table to a screen reader. Its rows were all read as the first one. It stays visible when its contents change, and a button in a cell can be reached.
- `Dialog`, `AlertDialog`, `BottomSheet` and `Drawer` stay above the keyboard.
- On iOS, the lower edge of typed text is no longer cut off in `Input`.
- An `Input` in a `Field` with an error shows its red border.
- `WebView` draws its `className` and keeps the height it is given.
- `HozoNativeControlsProvider` lets an app use the platform's own controls for `Switch`, `Slider`, `Menu` and others. Without it nothing changes.

### A2UI

- `@hozo/a2ui/basic` draws A2UI's own Basic Catalog, all 18 components and 14 functions, so an agent written for it works without changes. It needs `@hozo/svg`, and `react-native-svg` on Native.
- Messages are read as v1.0 and v0.9.1 write them. `@checks`, `@index` and `createSurface.metadata` were refused before.
- A catalog can have functions of its own. Hozo's catalog adds `Progress`, `Spinner`, `NumberInput` and `Table`.

### Tools

- `hozo widget` compiles a declarative component to SwiftUI or Jetpack Glance source, for home-screen widgets and iOS Live Activities. `hozo mcp` has it as a tool that writes no files.
- Each diagnostic links to its explanation in the [diagnostics reference](https://iray-tno.github.io/hozo/docs/reference/diagnostics/).
- `hozo manifest --sources` records what names a field drawn by your package's own `Field`, so apps that use it get the same accessible-name check.
- `next build` no longer fails now and then with `ENOENT … rename`.

## 0.10.1

Hozo 0.10.1 adds `hozo mcp`, which gives AI coding tools the CLI's read-only commands as Model Context Protocol tools. The experimental NitroUI target moves to NitroUI 0.7.0. Nothing changes when you upgrade from 0.10.0 unless you use `@hozo/nitro-ui`.

### Tools

- **`hozo mcp` runs a Model Context Protocol server over stdio.** It is for clients that cannot run `hozo` from a shell. Its tools are `hozo_show`, `hozo_explain`, `hozo_square` and `hozo_spec`. Each returns the same JSON report as the command run with `--format json`. Commands that write files are not available through it. To add it to a client, configure `{"command": "npx", "args": ["@hozo/cli", "mcp"]}`.

### NitroUI (experimental)

- **`@hozo/nitro-ui` follows `nitro-ui-renderer` 0.7.0.** That release removed `scaleZ`, so `scale-z-*` is now reported with a diagnostic instead of being emitted. The bundler plugin's context type accepts the `target` that 0.7.0 passes. NitroUI still has no accessibility props, so the plugin still emits none by default.

## 0.10.0

Hozo 0.10.0 supports Expo's Web output: `expo export --platform web` and the Expo dev server compile your files to DOM elements and CSS, as Vite and Next do. It also makes more React Native code work unchanged on the Web, and lays out `Pressable` as React Native does, which can change how an existing Web page looks. Public npm packages and Rust library crates still release together.

### Upgrading from 0.9

- **On the Web, the children of `Pressable` and `TouchableOpacity` stack in a column, as on React Native.** A `Pressable` holding an icon and a label used to put them on one line; write `flex-row` to keep it. `flex` alone no longer makes a row, and the compiler warns (`FLEX_DIRECTION_UNSAID`). A `Pressable` with `href` is now a block of its own instead of flowing inside a line of text; use `Link` there.
- **An Expo project's Web build changes from React Native for the Web to Hozo's DOM output.** The `metro.config.js` stays the same. `react-native-web` stays in the project for Expo Router and for components Hozo does not compile.

### Expo

- In an Expo project, `platform: 'web'` compiles to DOM elements and CSS. Each module carries its own CSS through Expo's pipeline, so an export writes it under `_expo/static/css` and the dev server replaces it on edit. Before, a page that used a Hozo component was blank.
- A `Pressable`, `Button` or `Link` written as the child of an `asChild` component keeps working. `<Link href="/x" asChild><Pressable>` used to lose the address and the press handler. The Expo starter template writes a link this way.

### React Native code on the Web

- `<Pressable style={({ pressed }) => …}>` keeps its style, and a child written as `{({ pressed }) => …}` is drawn.
- `<ScrollView contentContainerStyle>` styles the content, including `gap`, `alignItems` and `flexGrow`. `contentInset`, `bounces` and the other platform scroller props no longer reach the page as HTML attributes.
- `{'\n'}` in a `Text`, `Paragraph` or `Heading` is a line break, and so is one in a string from your data. `whitespace-*` classes still decide.
- A `ScrollView` given callbacks or a spread can be scrolled from the keyboard.
- `paddingVertical`, `paddingHorizontal`, `marginVertical`, `marginHorizontal`, the `start` and `end` names, a numeric `lineHeight` (in pixels) and `writingDirection` in a React Native style mean what they do on Native.

### Components

- On the Web, the entries of a map's list in `@hozo/maps` are at least 24 by 24 pixels, the minimum target size of WCAG 2.2.

### Tools

- `hozo init` imports `@hozo/ui`'s theme whenever the package is in `package.json`, not only with `--ui`.
- `hozo init` sets `allowImportingTsExtensions` when the project uses `@hozo/ui`, whose source needs it, so `next build` type-checks.

## 0.9.0

Hozo 0.9.0 lets you take part of a page out of reach with `inert`, fades a `Dialog`'s scrim with its panel, and slides `SortableList` rows when your app reorders them. On React Native it draws text it used to lose, follows dark mode in more places, and no longer stops a build for a class that does no harm. Public npm packages and Rust library crates still release together.

### Upgrading from 0.8

- **On Native, some classes that were dropped without a word now give a warning.** The compiler reports what it cannot draw in a pattern's other class props, such as `scrimClassName` and `itemClassName`. These are warnings, so a build that passed still passes.
- **On Native, some errors are gone.** A cursor shape React Native lacks, such as `cursor-not-allowed`, becomes `cursor: 'auto'` with no report. A `transition-*` with nothing to animate is one warning. A layout that would come out wrong is still an error.
- **On Android with React Native 0.89, a cell of a `WindowedTable` or a `scrollable` `Table` no longer has its column's name in its own name.** TalkBack says the column itself there. Check tests that look for the longer name.

### Components

- `View` and the semantic containers take `inert`, for something that stays on the page but must not be reached, such as a closed drawer. On Native, touch and screen readers skip it, but a hardware keyboard can still focus a control inside.
- `Dialog` in `@hozo/patterns` takes `scrimClassName`, a scrim that can fade out with the panel. `closeOnBackdropPress` takes a press on it, so it also works for a dialog that fills the window. The `Dialog` in `@hozo/ui` already has its own scrim and does not take this prop.
- `SortableList` slides its rows when the app changes the order itself, such as an undo or a "Sort" button. Reduced motion turns it off. `ordered` renders `<ol>` on the Web.
- `Icon` takes a `viewBox`, for icons not drawn on a 24-unit grid.
- Disabled `Button`, `Input` and `Combobox` in `@hozo/ui` show the "not allowed" cursor on the Web.

### React Native

- A value written between strings is drawn again. `<Pressable>Pressed {count} times</Pressable>` lost the number and split the line in two.
- A class resolved at run time follows dark mode when its theme token has a `--dark` value. Before, A2UI's text was close to unreadable on a dark card.
- A chart's axis text and lines take the surrounding text colour, as on the Web. They were always black.
- `leading-*` and `tracking-*` beside a `text-*` size now work in a pattern's other class props, as they do in `className`.

### Android with React Native 0.89

- TalkBack says how long a `FlatList` is and where each row sits. With `numColumns` it says the length only.
- TalkBack says the shape of a `WindowedTable` and a `scrollable` `Table`, then the row and the column as either changes. Rows of a table inside a `FlatList` are no longer counted as items of that list.
- On Android 13 or later, `[line-break:strict]` and `[word-break:auto-phrase]` on a `Text` decide where Japanese lines break. iOS has no such control.

### Tools

- `next build` no longer stops on type errors in a new `create-next-app` project that uses `withHozo` or `@hozo/a2ui/catalog`.
- Editing the theme while the Vite dev server runs now restyles `@hozo/ui` and other packages that ship their source, without a restart.
- The experimental owner preflight in `@hozo/metro` accepts Metro 0.88, which React Native 0.89 uses.

## 0.8.0

Hozo 0.8.0 adds three packages: `@hozo/a2ui` draws an agent's A2UI messages with your components, `@hozo/maps` draws MapLibre maps on Web and Native, and `@hozo/nitro-ui` is a first experiment with NitroUI. It also adds lists the user can reorder by dragging, and many of the components that `@hozo/ui` was missing. Public npm packages and Rust library crates still release together.

### Upgrading from 0.7

- **On Native, text classes on a component now reach the text inside it.** `<Card className="text-lg">` changed the text on the Web and did nothing to it on Native. Check components you already pass a `text-*` or `font-*` class.
- **`onKeyPress` on a compiled Web `TextInput` runs on `keydown`.** It now hears Escape, Tab and the arrow keys, which it never did before. `onSubmitEditing`, `blurOnSubmit` and `returnKeyType` now work there too.
- **On Native, a `Link` inside text is text.** It wraps with the line and is read as a link of that text. Hover and focus styles on such a link no longer apply.
- **A press handler spread onto a `TableRow` now runs.** Before, it was dropped without a word. When a spread on a `ListItem` or `TableRow` holds both `onPress` and `onClick`, `onClick` is kept, with a warning.

### New packages

- **`@hozo/a2ui`** draws [A2UI](https://github.com/google/A2UI) v1.0 messages from an agent on Web and Native. Its catalog has 19 components from `@hozo/ui`, with forms, validation and streaming. Bar, line, pie and donut charts are a separate entry that needs `@hozo/charts`. `hozo spec a2ui` prints the catalog's JSON Schema for a prompt or a validator.
- **`@hozo/maps`** draws interactive MapLibre maps with the same components on Web and Native: sources, layers, markers, popups and the user's location. A map comes with a list a screen reader can walk, and `findNativeStyleGaps` reports what in a style Native does not draw. On Web it needs `maplibre-gl`, and on Native `@maplibre/maplibre-react-native`. The Native half has run on an Android emulator and an iOS simulator, not yet on a phone.
- **`@hozo/nitro-ui`** is experimental. It compiles Hozo components for NitroUI 0.4.0, which has no accessibility props, so its output is not usable by screen-reader users yet. It warns on every element that loses some.

### Lists the user can reorder

- `SortableList` in `@hozo/patterns` is reordered by dragging a handle, vertically, horizontally or in a grid, on Web and Native with one API. Rows slide into place, and the list scrolls when a row is dragged near its edge.
- `SortableScope` lets rows move between lists, and `SortableTarget` takes a dropped row, such as a trash can. `renderPreview` draws something else under the pointer.
- Every move also works without a drag: by keyboard on the Web, with each step announced, and by screen-reader actions on Native.
- Windowed lists are not supported yet. On Native, a very fast drag inside a `ScrollView` may scroll it instead.

### Components

- New in `@hozo/ui`: `Markdown` for text that arrives while the app runs, `Table`, `Carousel`, `ContextMenu`, `Toaster`, `NumberInput`, `Progress`, `Spinner`, `Chip` and `Separator`.
- `ErrorBoundary` is new in `@hozo/core`, and `@hozo/ui` has one drawn with your theme. If your fallback fails too, a plain one that does not depend on Hozo is shown.
- `LineBreak` is new in `@hozo/core`: `<br>` on the Web and a newline on Native.
- `TableRow` takes `onPress`, for a press anywhere in the row, as `ListItem` already did.
- `View` and the semantic containers take `onFocusWithinChange`. On the Web, `View` takes `focusable` and `tabIndex`.
- `CodeBlock` can scroll to a line with `scrollToLine`. On Native, part of a code line can be selected and copied.
- `CommandPalette` commands take a `detail` line. `Breadcrumb` links take `linkClassName`, and in `@hozo/ui` they show the focus ring.

### Tools and build output

- `hozo spec` prints the components, tokens and types of `@hozo/ui` without loading the compiler. The same data is at `@hozo/ui/spec.json`.
- `whitespace-pre-wrap` compiles on Native.
- On the Web, React Native's own props, such as `hitSlop` and `accessibilityActions`, no longer reach the DOM. `cursorColor` and `selectionColor` now work on a compiled `TextInput`.
- An `accessibilityValue` that may be `undefined` no longer throws during render on the Web.
- `import { CommandPalette as HozoCommandPalette } from '@hozo/core'` no longer fails with `RUNTIME_IMPORT_COLLISION`.

## 0.7.0

Hozo 0.7.0 fixes a crash in React Native lists, makes Web and Native builds smaller, and stops printing warnings about installed packages. It also fills gaps that building a whole dashboard found in the components. Public npm packages and Rust library crates still release together.

### Upgrading from 0.6

- **A themed or responsive style in a callback outside a component is refused on Native.** A `dark:` or breakpoint style in a `renderItem` or `.map` callback used to build and then crash. Inside a component it now works. A callback declared at the top of a module, with no component around it, is a build error: move it into the component that uses it.
- **Text props that did nothing on the Web now work.** `numberOfLines` cuts text, up to 10 lines, and `selectable={false}` stops selection. Check a `Text` that already had either.
- **There are new warnings to read.** A text and background colour below 3:1 contrast is reported when both are known at build time, and so is a `ListItem` with an `onPress` and no control inside it.

### Smaller builds

- **Web.** A production Vite build leaves out the CSS of `@hozo/ui` components the app does not draw. The dashboard template's CSS went from 14.1 to 9.4 KB gzip. An app with one `LineChart` ships 20.9 KB gzip of JavaScript, down from 31.7 KB.
- **Native.** Importing one component from `@hozo/ui`, `@hozo/semantics` or `@hozo/charts` no longer loads the others. Drawing with `@hozo/svg` no longer bundles Skia unless a filter needs it. A `LineChart` alone went from 1.87 to 1.11 MB in a production iOS bundle.

### Build output

- Each warning names its file. Warnings about packages in `node_modules` are left out and counted in one line at the end. `HOZO_SHOW_DEPENDENCY_WARNINGS=1` shows them.
- A component that hands on the class props it was given no longer warns.
- When the compiler cannot load, the error says why for each binding it tried.

### Components

- `ListItem` takes `onPress`, for a press anywhere in the row beside the row's own control. `Field` takes `controlId`.
- Semantic primitives accept `ref`. `View`, `Text`, `Image`, typography and semantic primitives accept `data-*`. Typography accepts `role` and `accessibilityLiveRegion`, and the Web `View`, `Text` and `Image` types accept `accessibilityRole`.
- `Button` on the Web works as a dnd-kit drag handle.
- `Card`, `Accordion`, `Toolbar`, `Tree` and the menu popups set their text colour, so text inside them is readable in dark mode.
- Today stays readable in a calendar when it is selected.
- `@hozo/ui` ships `COMPONENTS.md`, every component and its props in one file, for coding agents.

### Charts

- Long category names are cut to leave room for the drawing. The tooltip and the table keep them whole.
- A light and dark palette follows the page's own theme, not only the system's.
- On Android, a chart keeps its accessible name after a touch.

### Frameworks

- **Next.js** builds `@hozo/ui` with Turbopack and webpack, and `next dev --webpack` can load Hozo in StackBlitz.
- **Astro** loads its content collections in `astro dev`.
- **React Native** builds a component that shows two different custom animations from separate returns.

## 0.6.0

Hozo 0.6.0 adds `@hozo/charts`, accessible charts for Web and React Native.
It also lowers many more Tailwind variants and arbitrary values on Native,
moves more of Tailwind onto `@hozo/canvas`, and renders the full set of SVG
filter effects on Native through Skia. Public npm packages and Rust library
crates still release together.

### Upgrading from 0.5

- **Arbitrary values that cannot resolve are now refused at build time.**
  On Native, `var()`, `calc()` that cannot be evaluated, non-colour literals
  and malformed filter, shadow or gradient strings used to be emitted as
  inert strings. On Canvas shapes, unresolvable `fill-[...]` and
  `stroke-[...]` colours used to become paint attributes with no effect,
  and `fill-current` or `stroke-inherit` became unresolved variables. Each
  is now reported (`CANVAS_CLASS_NOT_LOWERED` on Canvas). Nothing that used
  to draw changes; remove or replace the class the diagnostic names.
- **Extended SVG filters on Native need `@shopify/react-native-skia`.** It
  is an optional peer of `@hozo/svg`, loaded only when a `<Svg>` tree
  contains a filter primitive beyond the ten that existed before. Install it
  if you use those primitives on Native; nothing else needs it.

### Charts

- `@hozo/charts` is published for the first time. It has Bar (grouped,
  stacked, horizontal), Line, Area, Composed (bars and lines, with a right
  axis), Scatter, Pie and Donut, Radar, Radial Bar, Funnel, Treemap, Sankey,
  Heatmap and Sparkline.
- Each chart is one named focus stop. Its active value moves by keys,
  pointer, touch or screen-reader swipe and is read as a sentence. Every
  chart has a summary of its range and extremes, and a table of its data
  for screen readers; past 1,000 categories the table is left out unless
  `showTable` asks for it. On Native the hidden table is mounted only while
  a screen reader runs.
- Series are told apart by more than colour: a key above the plot, direct
  `endLabels`, and an optional theme `texture` of patterns and dashes.
  `ChartThemeProvider` and `theme` set the palette (with light and dark
  pairs), bars, lines and frame.
- `references` draws targets and ranges, `brush` picks a run of rows,
  `ChartSync` shares the active category between charts, `curve="monotone"`
  smooths lines, `x.type: 'time'` and `y.scale: 'log'` add time and log
  axes, and marks animate to new data unless the reader asks for reduced
  motion.
- Large charts stay fast: at 20,000 values every measured chart first draws
  in 0.35 s or less on the Android emulator and the iOS simulator, and a step
  of the active value takes about a frame. See
  [the measurements](docs/measurements/charts-scale.md).

### Native styling

- **Variants.** `group-*` from an interactive ancestor (`HozoInteractionQuery`),
  same-component `peer-*`, `focus-within:` and `has-*:`, `data-*` and
  `group-data-*`, parent variants before `*:` and `**:`, form validation
  (`required:`, `invalid:`, `user-invalid:` and the rest), and compile-time
  `supports-[...]:` queries. Each opt-in scope adds no host `View`.
- **Pseudo-elements.** `before:` and `after:` (with `content-[...]`),
  `marker:` on lists, `first-letter:` on text, and conditional
  `placeholder:`, `selection:` and `caret-*` colours on `TextInput`.
- **Lengths and math.** Viewport units across every numeric length, `rem`
  thresholds in viewport and container variants, `calc()`, `min()`, `max()`
  and `clamp()` against the viewport, `@container` units, the box itself,
  or a parent in the same component (`HozoMeasuredParent`). `%` grid rows
  work in a grid of definite height. Where a `%`-mixed `calc()` cannot
  measure its parent, the diagnostic names what to use instead.
- **Arbitrary values.** `flex-1/2` fractions and `flex-[...]` lengths,
  arbitrary scale and translate, percentage radius, padding and gap,
  `sr-only`, `backdrop:backdrop-blur-*` on `Dialog`, and opacity modifiers
  on arbitrary and palette colours (`bg-[#f00]/50`, `bg-blue-500/[0.35]`),
  also on Web and Canvas.
- Relative leading and tracking resolve against a known font size, also
  when it is responsive or in `rem`. Unused `StyleSheet` entries and
  interaction wrappers that can never apply are no longer emitted, and a
  `HozoPressable` transition follows a prop or theme change.

### Canvas and SVG

- `@hozo/canvas` gains `blendMode`, `strokeDash`, `shadow`, `blur`, skew and
  text transform and decoration, on Web Canvas 2D and Native Skia. The
  compiler lowers the matching utilities, plus colours, borders, sizes,
  radius, opacity, transforms and `Canvas.Text` typography.
- `@hozo/svg` exposes all 26 SVG filter effect elements on Web, and renders
  them on Native through Skia, including lighting, convolution, component
  transfer, turbulence, tiles and images.

### Components and tooling

- `Breadcrumb` in `@hozo/semantics` and `@hozo/core`, and a themed one in
  `@hozo/ui`.
- `@hozo/compiler-wasm32-wasi` ships the compiler as WebAssembly, for hosts
  that cannot load a native addon, such as a StackBlitz WebContainer. An
  ordinary install does not download it. It is built on emnapi v2, which is
  still a pre-release.
- Project discovery reads only the `.gitignore` files that can apply to a
  package, which made the example Vite build about 40% faster in a monorepo.

## 0.5.1

Hozo 0.5.1 fixes regressions and overlay bugs that an app migrating from
Tailwind found on 0.5.0. There is nothing to change when upgrading from
0.5.0, but two overlay fixes change behavior that you may have worked around
(see below).

### Vite

- **`CLASS_NOT_IN_RUNTIME_MAP` no longer floods a project that styles its
  plain classes with other CSS.** 0.5.0 reported every class in a file
  outside Hozo's `content` walk. A project that sets
  `content: { include: [] }` therefore got a warning for every class it had,
  hundreds in a real app, although each class still applied. The warning is
  now off in that case. It is also off when Tailwind's own Vite plugin
  (`@tailwindcss/vite`) is in the config, because that plugin writes a rule
  for every class it scans. A project with neither is checked as before,
  and Metro is unchanged.

### Popover and Tooltip

- **Pressing the trigger of an open `Popover` closes it.** In 0.5.0 the
  press closed the panel and then reopened it at once, so the trigger
  could only open it. This also fixes `@hozo/ui`'s `Popover`.
- **Tab out of a non-modal `Popover` moves on to the next control.**
  `FocusScope` used to send focus back to the trigger on every close. It now
  returns focus only when focus is still in the panel or has gone nowhere,
  as with Escape or a press on empty page. This applies to every overlay
  built on `FocusScope`, not only `Popover`.
- **A disabled `Tooltip` closes and stays closed.** In 0.5.0, setting
  `disabled` on an open tooltip froze it on screen, for example over a popup
  its trigger had just opened. A controlled `open={true}` is now overridden
  by `disabled` too, and `onOpenChange(false)` is called.

If you added a workaround for any of these on 0.5.0, such as a capture-phase
handler on a `Popover` trigger or forcing `open={false}` on a disabled
`Tooltip`, you can remove it.

## 0.5.0

Hozo 0.5.0 adds the `hozo` CLI, makes Tailwind's class order the default
throughout the compiler, and uses one Native text inheritance rule. Ordinary
Vite, Metro and Next.js builds read styling contracts from the installed
component packages. Public npm packages and Rust library crates still
release together.

### Upgrading from 0.4

- **Update installed `@hozo/*` packages together and restart the bundler.**
  Metro, Vite and Next.js no longer scan source merely because a dependency
  is under `@hozo/`. Ordinary builds capture class candidates from installed
  manifests. An incomplete capture stops the build and names the package,
  including older Hozo manifests that lack this data. For your own
  source-distributed package, publish a v2 manifest with
  `hozo manifest --sources <glob> --compiled-by-consumer`. Use
  `--compiled-by-consumer` only if the app compiles those sources. An explicit
  `content.packages` list remains a source-scanning override and disables
  the automatic capture.
- **Check conflicting classes that used to rely on their written order.**
  A captured project uses its own Tailwind ordering; standalone calls and
  builds without a captured CSS context use Hozo's built-in Tailwind facts.
  For example, with default spacing, `p-4 p-2` now selects 16px in the
  standalone compiler. `TAILWIND_ORDER_AS_WRITTEN` names conflicts still
  left in written order around unrankable classes. Remove the losing class
  if its order mattered.
- **Native text can inherit across component and `children` boundaries.**
  Visible text still gets its styles at build time. Only where Hozo cannot
  see the relationship does the nearest text-styled container supply the
  missing fields at runtime. If a migration needs the old behavior,
  set `nativeTextInheritance: 'compiled'` in Metro's `withHozo` options.
  The older experimental whole-component options (`textInheritance` and
  `textStatic`) and their generated component entry points are removed.
  Regenerate compiled output made with that experiment.

### The `hozo` CLI

- `npx @hozo/cli dry-fit .` measures what Hozo would lower in an existing
  React Native project. `hozo square` checks configuration, peers, theme
  tokens and code; `--compare` and `--fail-on new-errors` support a CI
  baseline. `dry-fit --file-signal` lets a corpus supply named file
  counters in its JSON report.
- `hozo init` previews setup changes for supported Vite, TanStack Start,
  Astro, Next.js, Metro and Vite-based Storybook projects. Pass `--write`
  to apply the changes. `hozo add` copies editable `@hozo/ui` components
  and the theme, with support for rewriting imports and comparing updates.
- `hozo show <file>` shows compiled Web and Native output, where each
  class list is resolved, and why a utility was refused. `hozo explain`
  reads the diagnostic catalog. `hozo manifest` and `hozo links` are also
  available through the CLI. The old `hozo-migration-audit`,
  `hozo-manifest` and `hozo-links` commands keep their previous stdout
  in 0.5 and print a deprecation notice on stderr.

### Styling and components

- Supported, statically known `tailwind-merge` calls and imported helpers
  can resolve at build time. Opaque values or custom merge configurations
  keep the original call. Scoped themes, font tokens and conditional
  transforms, filters, gradients, shadows and RTL edges have additional
  Web/Native parity fixes.
- Patterns and form controls can use prepared owner styles, including
  Drawer, BottomSheet, Popover, Tabs, CodeBlock and date pickers.
  Style literals stay at the caller where supported; dynamic values
  retain their runtime paths. The [owner evidence index](docs/measurements/styling-fact-status.md)
  describes the tested shapes and their limits. Third-party v2 manifests
  can supply candidates; third-party owner authoring is not a public API.
- Build diagnostics now flag classes missing from the runtime candidate
  map. Native development builds also warn about unknown runtime classes;
  use `markerClasses` for names meant only as application or test markers.
  Native `TextInput` can use supported `placeholder-shown:` styles and
  lower `selection:bg-*` to its selection color.
- `SubmitButton` submits a Hozo `Form`. `WindowedTable` uses fixed row
  heights and declared column widths to window Native rows while keeping
  a semantic Web table. `Dialog` supports optional backdrop dismissal.
  Web `Image` forwards intrinsic sizing and load hints without the
  compiler; Web `Video` can use the browser's own playback and poster
  attributes even on pages that never hydrate.

The release ships the eight native Node compiler bindings. The optional
WASI binding is exercised in packed-consumer tests, but is not published
in 0.5.0.

## 0.4.0

Hozo 0.4.0 adds code blocks and resizable panes, follows a site's own dark-mode
switch, moves the React Native floor to 0.87, and fixes a long list of Native
layout and spread-prop bugs. Public npm packages and Rust library crates
continue to release together.

### Breaking changes

- **React Native 0.87 is the lowest supported version** (`react-native: >=0.87`).
  `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and
  `expo-asset` `>=58 <59`). Native gradients are read from `backgroundImage`
  again; the `experimental_backgroundImage` spelling only existed for 0.86.
- **`HozoAnimated` and `PresenceContext` move** from `@hozo/primitives` to
  `@hozo/engine` (`@hozo/engine/generated/animated`).
  `@hozo/primitives/generated/animated` is gone. Compiled output still imports
  them through `@hozo/core/generated/animated`.
- **Changed markup:**
  - `Del` renders a semantic `<del>` on Web instead of `<s>`.
  - Accordion wraps each panel's content in a node of its own
    (`panelContentClassName`).
  - The `@hozo/ui` Slider draws its rail with the new `railClassName` element
    rather than the track's `::before`.

### Components

- Add **CodeLines and CodeBlock**. The application supplies the tokens; the
  blocks handle:
  - semantic line marks;
  - hidden gutters and line numbers;
  - wrapping, accessible scrolling and copy feedback;
  - a `maxHeight` that windows long content on both platforms, while a screen
    reader can still read every line.

  Native clipboard access comes through `CodeClipboardProvider`. The model, the
  Shiki connection and fence metadata are separate subpaths; no highlighter is
  bundled.
- Add **Splitter and ResizablePane** on a portable one-axis drag behaviour. They
  support pointer drags, Web keys and Native accessibility actions, logical
  sides, collapse/restore and change/commit callbacks. The `@hozo/ui` handle is
  a 1px divider with its focus ring centred on it.
- **Animation:**
  - Accordion panels animate opening and closing.
  - Switch's thumb slides.
  - Native control indicators animate to their new look through `HozoAnimated`
    when their classes ask for a transition, and respect reduced motion.
  - `HozoAnimated` can animate position and size, for the properties its
    transition spec names.
- **New props:**
  - `Menu` and `Combobox` take `defaultOpen`.
  - `BottomSheet` takes `handleBarClassName`.
  - `Accordion` takes an `indicator`.
  - A `Tree` branch opens and closes on press.
- **Web layering:** Tooltip and the date pickers render in the top layer, and
  Dialog centres itself even under a CSS reset.
- **Look:** SegmentedControl, CommandPalette, CodeBlock and BottomSheet have
  refined default looks.

### Compiler, styling and Native runtime

- **Dark mode** follows a project's own `@custom-variant dark (...)` on Web, for
  `dark:` and for paired `--dark` tokens. Without one, it is
  `prefers-color-scheme`, as before.
- **Native transitions:** the Native candidate module emits a transition table
  for `transition-*`, `duration-*`, `delay-*` and `ease-*`, instead of reporting
  them as Web-only.
- **Spread props on Web:** props that reach `Button`, `TextInput`, `View`,
  `Text`, `Image` and the document primitives through a spread are translated
  as on the uncompiled primitive. `onPress`, `onChangeText` and the
  accessibility props work again, and a prop written after a spread wins. On
  Native, a caller's spread `style` composes with the compiled classes rather
  than replacing them.
- **Native layout fixes:**
  - The BottomSheet, Drawer and Menu sheets sit at the right edges and clear
    safe areas and notches.
  - FloatingPositioner places panels against their parent and the real window.
  - String children of overlays, Accordion and Tabs are drawn.
  - The ColorPicker tracks, Avatar status dots, SegmentedControl labels and
    dashed rounded borders on Android all draw correctly.
- **Smaller Native bundles:** Metro rewrites `@hozo/engine` imports to their
  defining modules too.
- **Native diagnostics:** `CLASS_NOT_DRAWN_ON_NATIVE` and `nativeClassReport`
  report the classes React Native cannot draw, with a reason, including those in
  class props the compiler does not lower.

### Migration audit

The Markdown report opens with a **Next steps** section. `--fix` prints, as a
diff, the `react-native` imports that the Web build moves to `@hozo/rn-compat`.
`--write` refuses files Git does not track.

### Upgrading and remaining boundaries

Update your installed `@hozo/*` packages together to 0.4.0, and React Native to
0.87 or later. If you import `HozoAnimated` from
`@hozo/primitives/generated/animated`, import it from `@hozo/core/generated/animated`.

The RFC 010 owner-contract work in this release, partial owner transforms and
the published handle carriers among it, is opt-in and changes no default output.
Native static state-slot coverage, device styling acceptance and Native
screen-reader checks of a windowed CodeBlock (#1643) remain tracked work.
Compiler conformance and successful builds are not claims of universal device
behaviour.

## 0.3.0

Hozo 0.3.0 adds opt-in media and embedded web content, project-aware migration
analysis, more accessible widgets and broader Native state styling. Public npm
packages and Rust library crates continue to release together.

### New packages

- **`@hozo/media`** provides Video and independent Audio players: HTML media
  elements on Web, `expo-video` / `expo-audio` engines on Native. Shared controls
  consume observed player state; seeking uses observed ranges. Posters, timed
  captions, plain-text WebVTT loading, caption selection, volume and playback
  rate/pitch requests follow the source's lifetime. `/source` handles resolution
  and disposal, with a separate optional `/source/expo` asset adapter. Native
  playback requires its Expo engine. See the [media guide](packages/media/README.md).
- **`@hozo/webview`** embeds web content through a named iframe on Web or optional
  `react-native-webview` on Native. Without that Native peer it presents a named
  browser link. Web messages are scoped to the owning frame; `title` is required.
  See the [WebView guide](packages/webview/README.md).

### Components and application integration

- Add **Avatar, Chip, Pagination, Stepper, OtpInput, CommandPalette and ColorPicker**
  in `@hozo/patterns`, with styled counterparts in `@hozo/ui`. Their names,
  selection/status descriptions and keyboard behavior are part of the component
  contract, not supplied by colour alone.
- Add semantic **Table** components, with native column sizing measured across
  cells; **Badge**, **Skeleton** and a Native **Meter** gauge extend status/data
  display. Skeleton descendants respect reduced motion.
- Add **FileDropzone** in `@hozo/form`, with accepted/refused file announcements
  and an application-provided or optional Expo Native picker. Add **Icon** in
  `@hozo/svg`, consuming the application's icon data without bundling an icon set.
- Add **Preformatted** in `@hozo/typography`: `<pre>` on Web, whitespace-preserving
  monospace Text on Native. Uncompiled View, Text and Image now forward host refs.
- **HozoI18nProvider** connects component strings, locale and reading direction
  to the application's i18n library. English fallbacks and structural i18next /
  react-intl adapters are included; no translation library is required. Drawer
  also accepts logical `start` / `end` sides.

### Compiler, styling and Native runtime

- Project Tailwind animations and keyframes reach both backends. StyleX conditions
  inside property values are supported. Project radius tokens and built-in radius
  overrides are respected; quoted class arrays contribute runtime candidates.
- Supported Native conditions can be negated and stacked across environment,
  breakpoints, containers and element/interaction facts. Link state styling uses
  the shared owner; transform resets and runtime state transforms preserve their
  CSS families. Unsupported predicates still produce diagnostics.
- Caller classes can override resting component styles without erasing explicit
  state styles. Web fallback candidate rules remain below raw Tailwind utilities,
  and conditional classes reach elements retained as components.
- Native patterns resolve their class-name slots through the project's resolver
  and share primitive interaction facts. Static interaction slots are wired for
  Chip, ColorPicker swatches, Pagination controls and CommandPalette pointer-state
  items. This does not enable every static slot or semantic predicate.
- Styled Button gains a Native pressed look. Checkbox and Switch use real
  indicators on both platforms. Non-transition Pressables/Text avoid animation
  values and listeners; large-list initial-mount tradeoffs remain under measurement.
- Interrupted colour transitions can read their own interpolated RGBA colour,
  so a second interaction continues from the observed intermediate colour instead
  of jumping to an endpoint. Motion owners share timing/state probes without
  adding animation work to plain Pressables.
- Metro rewrites recognized named barrel imports to defining modules, avoiding
  unrelated component imports. Unknown and namespace imports remain conservative.

### Migration audit

The audit now consumes the compiler-owned `@hozo/compiler/analysis` result,
including full lowering findings and authored/unmapped locations. It inventories
JS/TS source separately from context modules, discovers `src/` and `app/` layouts,
and prepares static theme, preflight, platform-scoped StyleX and tsconfig facts.
Executable configuration is not run; absent, invalid and unassessed context remain
distinct. Supplied static font facts can inform diagnostics, not prove device fonts.

React Native import, JSX tag, surviving reference and copied-value journals explain
actual rewrite decisions. Baseline comparison and `--fail-on error|new-errors`
support CI gating without conflating compiler output with production/runtime proof.
Interactive stdout is Markdown; piped stdout remains JSON. Bluesky-specific ALF
checks remain in its pinned corpus measurement rather than the generic report.

**JSON consumers need schema 3.** Older baselines cannot establish a schema-3
semantic comparison; generate a new baseline under the documented context policy.
See the [audit guide](packages/migration-audit/README.md).

### Upgrading and remaining boundaries

Update your installed `@hozo/*` packages together to 0.3.0. Media and WebView are
opt-in rather than additions to the core facade. Native media needs the tested
Expo engines; applications that do not use media do not gain them.

Media engine policy, autoplay, DRM, fullscreen/PiP and device rendering are not
made identical across platforms. Native static state-slot coverage, device styling
acceptance, Dialog TalkBack focus restoration and iOS Three cold-render performance
remain tracked work. Compiler conformance and successful builds are not claims of
universal device behavior. Three renderer selection and supported capability
boundaries remain those documented for 0.2.0; this release does not add a new GPU backend.

## 0.2.0

Hozo 0.2.0 adds Three.js rendering, forms, styled UI, motion and SVG filters,
with substantially broader browser and Native verification. All public npm
packages and Rust library crates release together at 0.2.0.

### New packages

- **`@hozo/three`** projects ordinary Three.js scenes into portable Hozo Canvas
  on Web and Native. The supported subset includes meshes, lines, points,
  sprites, instancing/batching, morphs, skinning, clipping, textures, fog and
  normal materials. Responsive surfaces support demand-driven invalidation,
  continuous frames, object picking and named keyboard/screen-reader controls.
  Separate `webgl`, `webgpu` and `r3f` entries host Web GPU rendering; the explicit
  `r3f-native` entry adds an experimental Expo GL host. These renderer families
  are choices, not silent fallbacks. See the [renderer guide](packages/three/README.md)
  and the separate [portable capability](packages/three/conformance.md) and
  [real-scene](packages/three/scene-conformance.md) evidence.
- **`@hozo/form`** adds Calendar, DatePicker, DateRangePicker, TimePicker and
  DateTimePicker, with locale-aware presentation and shared date/time rules.
  Form coordinates submission and invalid controls; TextArea adds multiline
  sizing/count feedback; NativeSelect uses a browser select, iOS ActionSheet,
  modal-list fallback or an application-provided Native presenter. See the
  [form guide](packages/form/README.md).
- **`@hozo/ui`** adds a styled layer over the existing primitives, patterns and
  new forms: buttons, inputs, toggles, sliders, accordions, tabs, overlays,
  selection widgets, calendars/pickers, layout and feedback components. It ships
  TSX source and theme tokens, compiled by the application's Hozo integration
  against its own theme, including paired light/dark colours. It does not ship
  a second widget engine or a prebuilt component stylesheet. See the
  [UI guide](packages/ui/README.md).
- **`@hozo/native`** provides an optional Android accessibility-focus observer
  and bounded retry for Dialog opener restoration. The application explicitly
  installs, rebuilds and wires it through `@hozo/behaviors/native`; no other Hozo
  package requires this native module. It is Android-only, tested with RN 0.87
  New Architecture, and does not guarantee every TalkBack restoration. See the
  [Native module guide](packages/native/README.md) and
  [ADR 006](docs/decisions/006-shipping-native-code.md).

### Components and motion

- `@hozo/patterns` adds Checkbox, Switch, Slider, Accordion, Popover, BottomSheet
  and Drawer. Popover, BottomSheet and Drawer retain their panels through exit
  transitions. FocusScope can focus a panel that mounts after the scope itself.
- `Presence` in `@hozo/primitives` and headless `usePresence` in
  `@hozo/behaviors` keep a child mounted for its exit, exposing
  `data-state="closed"` as the style condition.
- Native supports transition-backed `starting:` opacity/transform entrance
  styles, including variant stacks, and the interpolatable subset of project
  `@keyframes`/`--animate-*` theme animations. Animated Text keeps a Text host.
  Reduced-motion hints cover entrance and exit styles; authors still choose
  their policy with `motion-safe:` or `motion-reduce:`. Unsupported properties
  remain diagnostic. See [ADR 007](docs/decisions/007-motion-is-written-as-classes.md).
- SVG adds Filter, FeColorMatrix, FeGaussianBlur, FeBlend, FeComposite,
  FeDropShadow, FeFlood, FeMerge, FeMergeNode and FeOffset, through both the
  `Svg` namespace and compiler imports. Android blur adapts root viewport scaling,
  density and kernel units; browser and iOS/Android pixel probes cover the shared
  examples. See [SVG filter contracts and limits](packages/svg/README.md).

### Compiler and integrations

- Source-distributed dependencies can contribute class candidates and be
  transformed. Declared `@hozo/*` dependencies are scanned by default;
  `content.packages` explicitly replaces that list. Theme paths are resolved
  from the project, theme aliases can chain, and paired `--dark` colour tokens
  produce Web media rules and Native conditional styles.
- The candidate scanner preserves `=` in arbitrary-value variants, restoring
  data-attribute-driven UI styling. StyleX accepts `@starting-style` and `data-*`
  attribute keys through the same motion conditions.
- Lowering requires trusted import bindings, preserves components when unknown
  spreads conceal the required shape, and refuses generated runtime-import name
  collisions instead of emitting ambiguous bindings.
- Web primitives and RN compatibility wrappers use React 19 ref props;
  Pressable ref forwarding is repaired. Existing author-facing ref usage remains
  supported.

### Verification and examples

- Browser Storybook exercises the expanded widgets in light and dark themes,
  including axe, approved screen-reader utterances, appearance and target-size
  checks. Real NVDA, VoiceOver and TalkBack workflows supplement those checks;
  neither axe nor a virtual reader is treated as proof of device behaviour.
- A React Native Storybook showcase and shared Web/Native examples cover
  preferences, overlays, SVG filters and the interactive Kumimono Three scene.
  Native Three probes cover lifecycle, pixels and a version-pinned glTF corpus.
- Packed-consumer smoke tests install actual tarballs outside the workspace on
  Node 22 and 24: compiler bindings, SSR, a themed Vite application, production
  Metro bundles and optional-module Android autolinking/codegen. Normal releases
  use OIDC and provenance. See the [release verification gate](docs/release-verification.md).
- The documentation site adds domain pages and Canvas/SVG workbenches, responsive
  code examples, a clearer conformance layout and improved navigation/branding.

### Upgrading from 0.1.x

1. Upgrade all directly installed `@hozo/*` packages together to `^0.2.0`, then
   refresh the lockfile. Rebuild compiled output; do not mix old compiler output
   with a different generated-code engine version. Rust library consumers should
   likewise use 0.2.0 together; code constructing or matching the expanded IR
   directly may need updates.
2. `@hozo/vite` and `@hozo/storybook` now require **Vite 8 (`^8.0.0`)**, replacing
   the previously advertised `>=5` range. Native SVG filters require
   **`react-native-svg >=15.9.0`**. React 19 and RN >=0.86 were already required;
   they are not new requirements in this release.
3. Import the new pattern components from `@hozo/patterns`, forms from
   `@hozo/form`, and styled components from `@hozo/ui`; `@hozo/core` retains its
   existing facade exports rather than automatically exporting every new widget.
   UI applications import `@hozo/ui/theme.css` in their Tailwind CSS entry and
   run a Hozo build integration to compile its source.
4. A module rejected with `RUNTIME_IMPORT_COLLISION` must rename its conflicting
   local binding. Components hidden behind untrusted bindings or unknown spreads
   are no longer optimistically lowered; make the import/shape explicit and
   review diagnostics. If you set `content.packages`, include all packages whose
   source you intend to compile, including `@hozo/ui`.

### Measured boundaries

- Portable Three is a documented subset, not a software implementation of
  WebGL. Affine texture/vertex interpolation, bounded line gradients and varying-
  depth fog remain approximations; lighting, custom shaders and GPU state use
  the appropriate GPU renderer. A portable capability percentage is not a
  percentage of arbitrary real applications that render correctly.
- Native GPU support remains experimental Expo prebuild support. iOS Simulator
  lifecycle evidence is not physical-iOS performance or VoiceOver/touch evidence;
  heavy iOS Expo GL submission latency remains open. No Expo Go, bare-RN or
  forced context-loss guarantee is introduced.
- Native SVG keeps upstream blend/blur limits. Android uses an isotropic capped
  kernel; object-bounding-box units and additional group transforms are not
  covered by the root blur correction.
- Native runtime-resolved classes do not acquire the static compiler's dark
  conditions. Native widget class-name slots are not universal runtime styling;
  use the documented style props where the component does not resolve them.
- Android Dialog opener focus restoration is improved, not universally solved.
  The optional native observer is not mandatory and must not be represented as
  a complete fix for every TalkBack/window transition.
- Native Calendar omits `accessibilityCollection` while the supported RN release
  has the upstream Android crash tracked in
  [#525](https://github.com/iray-tno/hozo/issues/525). Reader evidence does not
  imply that collection metadata is exposed on that path.

Package-level notes live beside each package. The [history audit](docs/releases/0.2.0-audit.md)
accounts for all 254 landed PRs since v0.1.0, including supporting tests and fixes.

## 0.1.0

Initial tagged release. The [tagged source](https://github.com/iray-tno/hozo/tree/v0.1.0)
is the baseline for the 0.2.0 audit.
