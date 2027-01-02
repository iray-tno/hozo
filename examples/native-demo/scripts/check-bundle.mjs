// Reads the bundle back.
//
// Building is not enough on its own: Metro will happily bundle a module
// that refers to an identifier nothing imported, because that is only an
// error when it runs. Exactly that shipped -- a compiled `TextInput` with
// no import behind it -- and the build was green. So the bundle is read.

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { duplicatedPackages } from './single-copies.mjs'
import { nativeThemeFailures } from './theme-evidence.mjs'

const bundle = readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'index.bundle.js'),
  'utf8',
)

// The compiled App, located by a string only it contains.
const marker = bundle.indexOf('you@example.com')
if (marker === -1) throw new Error('the example App is not in the bundle')
const app = bundle.slice(marker - 4000, marker + 2000)

const failures = []
const expect = (condition, description) => {
  if (!condition) failures.push(description)
}

// Every primitive the example uses reaches the bundle bound to something.
for (const component of ['View', 'Text', 'TextInput', 'Image', 'ScrollView']) {
  expect(app.includes(`_reactNative.${component}`), `${component} is imported from react-native`)
}
expect(app.includes('HozoFlatList'), 'HozoFlatList is used for virtualized lists')
expect(/HozoSpaced/.test(bundle), 'HozoSpaced is bundled')
expect(/HozoDialog/.test(bundle), 'HozoDialog is bundled')
expect(/smoke-grid/.test(bundle), 'the device acceptance grid is bundled')
expect(/smoke-horizontal-scroll/.test(bundle), 'the horizontal ScrollView fixture is bundled')
expect(/smoke-row-/.test(bundle), 'the virtualized renderItem fixture is bundled')

// Canvas is deliberately not here. Skia is an optional peer and a
// multi-megabyte one: folding it in took this bundle from 4.4 MB to
// 5.7 MB, past the budget below, and that budget measures what Hozo costs
// a typical app -- a number that stops meaning anything with an optional
// renderer most apps never install inside it. It has its own entry and
// its own check; see `check-canvas-bundle.mjs`.
expect(!/react-native-skia/.test(bundle), 'Skia stayed out of the ordinary bundle')

// One copy of each package: a second one reads its own state, not the app's.
const twice = duplicatedPackages(bundle)
expect(twice.length === 0, `one copy of each package, not two of ${twice.join(', ')}`)

// The utilities became styles and props, and no className survived.
expect(app.includes('placeholderTextColor'), 'placeholder-* became a TextInput prop')
expect(app.includes('accessibilityLabel'), 'the accessible name reached the field')
expect(!/className/.test(app), 'no className is left in the compiled output')
expect(/style: hozoStyles\./.test(app), 'elements reference the generated StyleSheet')

// Text styles set on the View were carried down rather than left behind.
expect(/fontSize:/.test(bundle), 'text styles reached the StyleSheet')

// The project's own theme, not Tailwind's defaults:  sets
// --spacing to 0.2rem, so  is 19.2 rather than 24, and --color-brand
// resolves to a real hex rather than the not-a-colour marker.
// The three theme assertions were here *and* again below, in a second
// block with its own reporting. Two copies of one rule is the thing this
// repository keeps finding drifted, and these had already started to: the
// pair below is what actually gates, because this block exits first.
// Kept there, deleted here.

// What Hozo adds to a Native app, measured as Hozo's own modules.
//
// This used to be one budget on the whole bundle, 4.6 MB, and the whole
// bundle is mostly not Hozo: React Native is 2.8 MB of it and the dev-only
// devtools another 0.8 MB, and the total differs by machine (4,648,596
// bytes locally against 4,685,584 in CI for the same commit). It crossed
// 4.6 MB as Hozo grew components -- Metro does not tree-shake, so an app
// that imports `@hozo/form` carries every form component -- and since only
// the Pages workflow runs this, nobody saw it fail from 2026-10-02.
//
// So the budget that means something is on Hozo's share: every module
// under the workspace's `packages/`, by its relative module name, which
// does not depend on where the repo is checked out. 450,930 bytes in 117
// modules when this was written. Crossing 500 KB is worth a look at which
// package grew and whether an app that does not use the feature now pays
// for it.
//
// Raised to 510 KB by #788, which crossed it at 501,200: Native `Meter`
// began drawing its bar, which is `@hozo/semantics`' `meter-gauge` (2 KB,
// paid by every app, since Metro does not tree-shake the semantics entry)
// and the `HozoMeter` leaves the census screen's compiled Meter imports
// (1.1 KB). A feature that was missing, not one an app pays for twice.
//
// Raised to 525 KB by #144's Avatar, which crossed 510 at 514,465: the
// pattern, its initials and its text-style split (8.3 KB together, paid by
// every app, since `@hozo/core` re-exports `@hozo/patterns` whole), and the
// `HozoAvatar`/`HozoChip` leaves the census screen now imports (2.3 KB).
// Every new component costs every app this until the facade is split, so a
// number that keeps moving is the argument for splitting it.
//
// Raised to 545 KB by #150's Stepper, which crossed 525 at 533,434 with
// Pagination beside it: the two patterns and their rules are 14.4 KB, and
// the census screen's leaves for them 2.3 KB. Third raise in a week -- the
// facade split above is now the open question, not the number.
//
// Raised to 560 KB by #144's Table, which crossed 545 at 549,107: the
// runtime parts are 11.5 KB (every app, through `@hozo/semantics`' entry)
// and the census screen's leaves 1.9 KB. Recorded on #683 as well.
//
// Raised to 590 KB by #152's CommandPalette, which crossed 560 at 574,439:
// the pattern, its ranking and the shortcut hook are 12.2 KB (every app),
// the census screen's leaves 1.2 KB. #149's OtpInput had already used most
// of the room that 560 left. Fifth raise; #683 again.
//
// Raised to 610 KB by #153's ColorPicker, which crossed 590 at 590,893: the
// pattern, its colour arithmetic and names are 13 KB (every app), the
// census leaves 1.2 KB. Sixth raise. The next component should wait for
// #683 rather than raise this again.
//
// Lowered to 460 KB when `@hozo/metro` began rewriting imports from Hozo's
// barrels to the modules that define each name (`modular-imports.ts`): the
// barrels stopped pulling every pattern in, and Hozo's share fell from
// 590,941 to 436,487 bytes with the census screen still using nearly every
// component. The budget sits just above that, so a regression shows.
//
// Raised to 480 KB after the share crossed 460 at 472,809 in CI (469,125
// locally) without a barrel coming back -- the check below stayed green.
// The room had gone to runtime class states and the patterns resolving
// their class props on Native (#886): 459,880 locally at 79777593, the last
// run that passed. The rest is features since, measured module by module
// against that commit: OTP caret and focus from the real field selection
// (`otp-input.native` and `otp-rules`, +4.6 KB), Button host IDs and typed
// DOM metadata (`button-host-*`, `foundation.native`, +2.1 KB), field-owned
// TextInput focus styles (`text-input-props.native`, +0.9 KB), the class
// resolver's state groups (+0.9 KB) and Stepper's state styles (+0.7 KB).
//
// Lowered to 460 KB when `@hozo/engine` joined `MODULAR_SOURCES`. The
// share had crossed 480 at 480,995 (CI and local agree) by +8.2 KB of
// features against 9fdc6fa7 -- slot facts and decorative-class owners in
// the patterns, `cx` moving into engine, ambient direction in the class
// resolver -- but the cause underneath was a barrel: `@hozo/primitives` and
// `@hozo/typography` import `blendColor` and `HozoTextSizeContext` from
// `@hozo/engine`, whose entry loaded every engine module, the DOM half
// included: 15 modules and 40.8 KB, `responder`, `dom-style`, `interactive`
// and `scrollable` the largest.
// With the import rewritten the share is 440,218.
//
// Raised to 485 KB after the share crossed 460 at 461,600 with #1187, and
// the Pages deploy -- the only job that runs this -- stayed red for a day
// while nothing else noticed. No barrel came back: the share moved in
// steps of 0.2 to 3.9 KB, each a merge that applied @hozo/ui's classes on
// Native at their real owners, read from the deploy logs: 459,508 at
// a6a561bc, the last pass; owner data-presence facts (#1187) 461,600;
// Calendar day and forwarded classes (#1188, #1190) 465,430; the
// date-picker frame and DateTime Done button (#1193, #1194) 469,335;
// TimePicker group and field (#1195) 471,054, value and period (#1196)
// 473,033; data equality facts (#1199) 473,188; portal typography (#1217)
// 473,496. That work (#1205) is not finished, so the room is for it; a
// jump of 15 KB at once is still a barrel, as it was every time before.
//
// Raised to 500 KB after the share crossed 485 and the deploy's last step
// stayed red for a week (the Pages deploy itself still went out). Again no
// barrel, the check below green throughout: 485,414 at 30367124, the first
// run over; 485,370 to 485,325 through #1309, #1314 and #1316; a Dialog scrim blur
// layer and the patterns' Native backdrop adapter (#1320) 488,035; shared
// Tailwind ordering templates in engine (#1324) 489,687.
//
// Raised to 510 KB with maintainer approval for #1424: 497,613 at 4b500340
// grew to 504,970 at cf6be6b7, then 505,291 at cb0e9c83 on Windows. The
// latter two have the same 146 modules; the last 321 is form (+272) and
// behaviors (+49). The barrel check still passes. This accepts the measured
// cost with 4,709 of room; it is not a runtime size reduction.
//
// Raised to 530 KB with maintainer approval for #1737. At 0c707f5f the
// existing module-length metric is 515,116 on iOS and 515,124 on Android;
// the last accepted baseline cb0e9c83 was 505,291 on iOS. Shared owner
// constants, form facts, ColorPicker and Dialog account for the growth,
// with no re-exporting barrel returning. This leaves 14,876 on Android.
// See docs/measurements/native-development-budget.md for the module census
// and the separate production measurement. The existing metric is retained.
//
// Raised to 545 KB with maintainer approval for #2049, when Native text
// inheritance became the default (decision 013). The share went from 526,338
// with `nativeTextInheritance: 'compiled'` to 537,711, all of it new runtime
// modules every app now loads: the reader and scope (`inherited-leaves`,
// 4.4 KB, with its forwards 5.8 KB), the inheritance contexts
// (`text-inheritance`, 2.7 KB; its protocol leaf 1.1 KB) and the scope provider
// (`inherited-text-scope`, 1.3 KB). Splitting them from RFC 006's whole-route
// reader had already taken the increase down from 14,014.
//
// Refreshed to 550 KB on main 1b655da6: the unchanged census screen now
// measures 547,285, compared with the recorded 537,711 default above. The
// runtime has gained inline-edge handling and owner-contract changes since
// that baseline. No facade barrel returned; the production increment gate
// stays at 8,000 raw / 3,000 gzip. The package census and production result
// are recorded in docs/measurements/native-development-budget.md.
//
// Raised to 555 KB on main f139b36e under the same standing allowance: 552,009
// with the same 155 modules, +4,724 over 547,285. Native text metrics
// resolving percentage, em and relative line heights and tracking (#2285 and
// the commits before it) account for it: engine +2,113, primitives +999,
// patterns +915, behaviors +697. No barrel returned.
//
// Refreshed to 562 KB after Native subtree and peer variants: the last
// green main was 554,002; current main reached 562,902. Keeping the subtree
// counters out of normal controls takes it back to 559,409 on iOS. See the
// measurement notes for attribution and the separate production gate.
//
// Raised to 565 KB with maintainer approval for the 0.6.0 release: main
// measured 562,197 after #2433, which exports `Breadcrumb` from
// `@hozo/semantics` and the `@hozo/core` facade, so every app loads it.
// The growth over the 559,409 accepted above is 2,788. #2433 is the only merge
// between the last green Pages run (91c437b3) and the first red one, and the
// charts work merged after it left the figure unchanged.
//
// Lowered to 561 KB when `@hozo/semantics` moved its Native components out
// of its entry (#2462): 562,197 fell to 558,606 on the same census screen,
// which still draws a Breadcrumb (#2433 added it to the census, so that
// part of the growth was the demo, not the facade). The ceiling leaves
// 2,394 and rejects the 562,197 before the move.
//
// Raised to 563 KB with maintainer approval for #2569: a caller's text
// classes on a component's View now reach its text on Native. The census
// screen measured 559,902 with the compiler before the fix and 561,094 with
// it, +1,192: the `hozoCallerText` runtime helper in `inherited-leaves`, and
// the scope and helper calls compiled into components that take a caller's
// class. No barrel returned. This leaves 1,906.
// Refreshed to 565 KB after #2598. Hosted iOS development bundles measured
// 562,530 before and 563,851 with inline links, with no watched barrel or
// Skia added. Keep 1,149 units of room; the whole-bundle ceiling and the
// production increment limit are unchanged. See the measurement notes.
//
// Raised to 605 KB with maintainer approval for #1643: the census walk now
// draws a 4000-line windowed CodeBlock, which TalkBack is sent through with
// `scrollToLine`. The demo had never loaded CodeBlock, so its whole stack
// arrived at once: 563,896 to 601,342 (+37,446), of which 35,594 is CodeBlock
// and code lines (code-block.native 13,216, code-lines.native 7,997,
// code/model 5,608, code-copy.native 3,505, code/reuse 2,777,
// code-block-types 1,661, code-clipboard 830). An app that draws a CodeBlock
// already loads these; what grew is what this screen measures, as with the
// Breadcrumb #2433 added to the census. No barrel returned. This leaves 3,658.
//
// Raised to 610 KB with maintainer approval, still for #1643: CodeBlock now
// measures a row of each kind and gives the windowed list every offset, so
// `scrollToLine` reaches line 2500 in one jump instead of crawling there.
// code-block.native 13,216 to 17,181 (+3,965): 601,342 to 605,307. About
// 0.6 KB of it is comments that survive compilation; they stay. This leaves
// 4,693. See the measurement notes.
//
// Raised to 615 KB with maintainer approval for #2657: main had reached
// about 609,970, and `@hozo/ui`'s NumberInput adds two translatable messages
// to `@hozo/behaviors`' catalogue ("Decrease {label}", "Increase {label}"),
// which this screen loads whole: 610,067. The demo draws no NumberInput; what
// grew is the message table every app carries. This leaves about 4,900.
//
// Raised to 625 KB with maintainer approval: the words of CodeDiff, DataGrid,
// ImageAnnotator, ResourceScheduler and TraceWaterfall joined the same table,
// 614,705 to 622,024 (+7,319, all of it `behaviors/i18n`). The demo draws none
// of them. They are here and not in `@hozo/ui` because decision 008 keeps
// Hozo's English in one table a project seeds its catalogue from. The matched
// production screen does not load the table and did not change. This leaves 2,976.
//
// Raised to 630 KB with maintainer approval, for the same table: the words of
// AudioWaveform, the empty date pickers and two Native labels had taken it to
// 624,920, and `@hozo/a2ui`'s seven messages to 625,858. It grows with every
// translatable word in Hozo, drawn here or not. If that asks for another raise,
// consider first whether an app has to load the words of components it does not
// draw.
//
// Raised to 635 KB for #3262: main had reached 629,598, and the live-focus
// probe loads DataGrid's 2,037-byte focus hook to measure it on a device. The
// hook reaches an app only with DataGrid. This leaves about 3,400.
//
// Lowered to 590 KB when that question was answered: 629,598 to 584,119, and
// 586,156 with the focus hook above. The large components keep their words in
// files of their own, and Metro follows `@hozo/behaviors/native`, which
// `index.js` imports from and which had loaded every behaviour and the whole
// catalogue with it. This leaves 3,844.
//
// Raised to 595 KB for #3311, at 590,044: `Dialog` holds a `PortalProvider`,
// so that what floats in a dialog, a Combobox's list first, is not drawn behind
// it. `behaviors/portal.native` is 3,660 of that, and reached this screen with
// it; the demo draws no Combobox, whose own modules stay out. This leaves 4,956.
const hozoBytes = (() => {
  const starts = [...bundle.matchAll(/__d\(function/g)].map((match) => match.index)
  starts.push(bundle.length)
  let bytes = 0
  for (let index = 0; index < starts.length - 1; index++) {
    const module = bundle.slice(starts[index], starts[index + 1])
    const name = module.match(/,"([^"]+)"\);/)?.[1] ?? ''
    if (/(^|[\\/])packages[\\/]/.test(name) && !/node_modules/.test(name)) bytes += module.length
  }
  return bytes
})()
expect(hozoBytes > 0, "Hozo's own modules were found in the bundle by name")
expect(
  hozoBytes < 595_000,
  `Hozo's modules stay below 595 KB of the Native dev bundle (were ${hozoBytes} bytes)`,
)

// The cause behind the six raises above, watched directly rather than
// through the number. A barrel that only re-exports reaches the bundle when
// some import of it was not rewritten -- a new package missing from
// `MODULAR_SOURCES`, a name the export table cannot follow, a compiled leaf
// importing the facade -- and from then on every component behind it is
// paid for again. The budget would show that eventually, after enough
// components; this shows it the first time. `@hozo/semantics` defined its
// components in its entry until #2462, so drawing a landmark loaded
// Breadcrumb, Table, Meter and the disclosure; its entry only re-exports now.
// `@hozo/typography` now keeps its semantic text definitions in a leaf, so
// its facade is watched too: otherwise merely adding CodeLines loads it in
// every app using a heading. `@hozo/engine` is
// listed: its Native entry re-exports the Web one, DOM helpers and all.
const moduleNames = [...bundle.matchAll(/,"([^"]+)"\);/g)].map((match) => match[1])
const barrels = moduleNames.filter((name) =>
  /(^|[\\/])packages[\\/](core|engine|patterns|primitives|behaviors|form|semantics|typography)[\\/]dist[\\/]index(\.native)?\.js$/.test(
    name,
  ),
)
expect(
  barrels.length === 0,
  `no re-exporting Hozo barrel is in the bundle (found ${barrels.join(', ')})`,
)

// The whole catalogue is for a project that seeds its own from it, which this
// one does not. One component importing `hozoMessages` would bring it back.
const catalogue = moduleNames.filter((name) =>
  /[\\/]behaviors[\\/]dist[\\/](messages[\\/]all|native)\.js$/.test(name),
)
expect(
  catalogue.length === 0,
  `no module loads every component's words (found ${catalogue.join(', ')})`,
)

// A control can publish to an opted-in ancestor without importing the
// descendant counters. Check the Metro graph, where dead exports alone
// do not stop the entire module from being bundled.
const hasSubtreeStore = moduleNames.some((name) =>
  /(^|[\\/])packages[\\/]primitives[\\/]dist[\\/]subtree-store\.js$/.test(name),
)
const hasSubtreeScope = moduleNames.some((name) =>
  /(^|[\\/])packages[\\/]primitives[\\/]dist[\\/]runtime-subtree\.native\.js$/.test(name),
)
expect(
  !hasSubtreeStore || hasSubtreeScope,
  'subtree counters are bundled only with a subtree scope',
)

// And a coarse ceiling on the whole, for the regression this check began
// as: a feature pulling a second platform layer or another large dependency
// into every Native app. Skia was that once (+1.3 MB, now its own entry).
expect(bundle.length < 5_000_000, `Native dev bundle stays below 5 MB (was ${bundle.length} bytes)`)

if (failures.length > 0) {
  console.error('bundle check failed:')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(`bundle check passed (${bundle.length} bytes; Hozo modules ${hozoBytes} bytes)`)

// The project's own theme rather than Tailwind's defaults. `global.css`
// sets `--spacing` to 0.2rem, so `p-6` is 19.2px and not 24; and
// `--color-brand` resolves to a real hex rather than the marker the
// compiler emits for a token it can't resolve.
//
// Check the complete App module. A fixed window once missed styles pushed
// away by safe-area output; checking every module then confused an unused
// candidate's unresolved marker with an unresolved colour in the App.
// Positive token checks belong here too: another module cannot prove the
// App received this project's 0.2rem spacing and brand colour.
const themed = nativeThemeFailures(bundle)

if (themed.length > 0) {
  console.error('theme check failed:')
  for (const failure of themed) console.error(`  - ${failure}`)
  process.exit(1)
}
console.log('theme check passed')
