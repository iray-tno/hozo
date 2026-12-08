# Native development bundle allowance

## 610,000: a windowed CodeBlock jumps to a far line in one step (#1643)

The census walk's first device run showed `scrollToLine` reading line 1 and
nothing for lines 2500 and 4000. Without `getItemLayout`, React Native ends
the list's spacer at the last measured row, so a jump far past it is clamped
there and the list crawls on a batch at a time. The line was not mounted in
time to be focused. `CodeBlock` now measures one row of each kind and gives
the list every row's offset.

Measured locally (Windows, Metro development bundle, one worker):

| Branch | Hozo modules | `patterns/code-block.native` |
| --- | ---: | ---: |
| `main` after #2623 | 601,342 | 13,216 |
| with the row layout | 605,307 | 17,181 |

All of the +3,965 is `code-block.native`: about 2.5 KB of code (the row
measurement, the offsets, and the cell that reports each row's layout) and
about 0.6 KB of comments that survive compilation. Removing those comments
would have scraped under 605,000 by a few hundred bytes. Raised to 610,000
with maintainer approval instead, leaving 4,693.

## 605,000: a windowed CodeBlock on the census screen (#1643)

The TalkBack census walk now draws a 4000-line windowed `CodeBlock` and
moves through it with `scrollToLine`, so the job can check that a line far
past the mounted window is focused and read. The demo had never drawn a
`CodeBlock`, so its whole stack entered the measured bundle at once.

Measured locally (Windows, Metro development bundle, one worker):

| Branch | Hozo modules |
| --- | ---: |
| `scrollToLine` alone, no CodeBlock on screen | 563,896 |
| with the census CodeBlock | 601,342 |

Of the +37,446, the CodeBlock stack is 35,594:

| Module | Length |
| --- | ---: |
| `patterns/code-block.native` | 13,216 |
| `typography/code-lines.native` | 7,997 |
| `typography/code/model` | 5,608 |
| `patterns/code-copy.native` | 3,505 |
| `typography/code/reuse` | 2,777 |
| `patterns/code-block-types` | 1,661 |
| `patterns/code-clipboard` | 830 |

An app that draws a `CodeBlock` already loads these. What grew is what the
census screen measures, as with the Breadcrumb #2433 put on it. No facade
barrel returned. The new ceiling leaves 3,658 units.

## 565,000: links inside Native text (#2598)

The Pages builds use Metro's iOS development bundle for the same Native demo.
The metric is the sum of Hozo's module lengths (UTF-16 code units).

| Main | Pages run | Hozo modules |
| --- | --- | ---: |
| `f5714fb4`, before inline links | [47668782980](https://github.com/iray-tno/hozo/actions/runs/47668782980) | 562,530 |
| `763a47da`, with inline links | [47702645707](https://github.com/iray-tno/hozo/actions/runs/47702645707) | 563,851 |

#2598 is the only merge between those runs. Native Link recognizes a Text
ancestor, selects the nested Text host and adapts its props there. The
development bundle grew by 1,321 units; the failing run reported no watched
facade barrel, Skia leak, or whole-bundle size failure. The previous ceiling
rejected it by 851. A fresh Windows bundle with one worker reproduced
563,851 exactly. The new ceiling leaves 1,149 units.
The full Native demo check also passed, including the separate Canvas
bundle. The matched Android production-screen increment was unchanged
from the green Pages run: 6,285 raw and 1,414 gzip bytes. The 5 MB
whole-bundle guard and production limits of 8,000 raw and 3,000 gzip bytes
remain unchanged.

## 563,000: a caller's text classes on Native (#2569)

Raised with maintainer approval. On React Native a caller's text classes on
a component's outermost View reached only the View: `<Card className="text-lg">`
styled Card's text on the Web and not on a phone. The fix publishes them to
the children the build cannot see, through the existing `HozoInheritedScope`,
and adds them after the copied container classes on each Text it can see,
through a new runtime helper, `hozoCallerText`.

Measured on Windows with the iOS development bundle, on the same branch with
the compiler and runtime before the fix (`75e1d135`) and after:

| Entry | Before | After |
| --- | ---: | ---: |
| Census screen (`index.js`) | 559,902 | 561,094 |

The 1,192 is the helper in `inherited-leaves` and the scope and helper calls
compiled into components that take a caller's class and render text. No
barrel returned. The ceiling of **563,000** leaves 1,906.

## 561,000: semantics components out of the entry (#2462)

`@hozo/semantics` defined its Native components in its entry, and
`@hozo/metro` binds an import to the module that defines the name. So an
app that drew one landmark, or whose compiled `Badge` or `Meter` leaf
imported from the entry, loaded every re-export beside it: `Breadcrumb`
and the `Link` it draws, `Table`, `Meter` and the disclosure. The entry now
only re-exports; the components live in `elements.native`, `details.native`
and `meter.native`, and the compiled `HozoBadge` and `HozoMeter` leaves
import those directly. The bundle check now rejects the semantics entry as
it does the other barrels.

Measured on Windows with fresh package builds and the iOS development
bundle, before (main `651afb73`) and after:

| Entry | Before | After |
| --- | ---: | ---: |
| Census screen (`index.js`) | 562,197 | 558,606 |
| A screen with one `Main` and one `Badge` | 111,848 | 67,377 |

The census figure before matches the Pages runs below. The census draws a
`Breadcrumb`, which #2433 added to it, so part of the 2,788 recorded below
was the demo using the component rather than the facade carrying it; the
module (2,500) is still in the census bundle after the change. What the
census no longer loads is the 17,735-unit entry, in exchange for the
11,069-unit `elements.native` and the 3,072-unit `meter.native`. The small
screen shows the cost for an app that draws no trail and no table: those
modules and their dependencies are gone.

The ceiling of **561,000** leaves 2,394 and rejects the 562,197 before the
change.

## 565,000: Breadcrumb in the facade

Raised with maintainer approval before the 0.6.0 release. The figure is
read from the Pages runs on main, which print it when the gate fails:

| Main | Pages run | Metric |
| --- | --- | ---: |
| `ce553b41` (#2410), accepted below | | 559,409 |
| `91c437b3`, last green | [46249168250](https://github.com/iray-tno/hozo/actions/runs/46249168250) | under 562,000 |
| `10ee895f` (#2433), first red | [46256590311](https://github.com/iray-tno/hozo/actions/runs/46256590311) | 562,197 |
| `2f8348c7`, current | [46333753929](https://github.com/iray-tno/hozo/actions/runs/46333753929) | 562,197 |

#2433 is the only merge between the last green run and the first red one, so
it took the figure over 562,000. It adds `Breadcrumb` to `@hozo/semantics`
and the `@hozo/core` facade, so every Native app loads its module whether or
not it draws a trail. The growth since the accepted 559,409 is 2,788; a green
run does not print its figure, so how much of that came before #2433 is not
recorded. Every run from `10ee895f` to current main measured the same
562,197, including the charts changes merged in between. The A2UI parity
harness failed in the same runs until #2453 fixed it, so this gate's failure
went unnoticed.

The ceiling of **565,000** leaves 2,803 units. Keeping `Breadcrumb` out of
apps that do not import it remains open as a follow-up.

## 562,000: Native subtree and peer variants

Fresh iOS Metro development builds on Windows, same workspace path and
dependency lockfile, with one logical CPU at Idle priority. The last green
Pages run was [`87a602c9`](https://github.com/iray-tno/hozo/actions/runs/45937190651).
The old 555,000 limit rejected both current main and the optimized branch.
The metric is still the sum of Metro module lengths (UTF-16 code units).

| iOS development build | Hozo modules | Metric |
| --- | ---: | ---: |
| Last green main, `87a602c9` | 155 | 554,002 |
| Before, main `632a211e` | 158 | 562,902 |
| After, subtree counter store no longer bundled by ordinary controls | 157 | 559,409 |

All 8,900 units of growth before the fix were in `primitives`.
The additions were the subtree store (3,077), subtree reporting context
(2,092), and peer context (413). Existing modules grew for TextInput
(2,070), Pressable and the group query adapter (1,167), plus layout and
input-prop changes (81). No watched facade barrel or chart module appeared.

The demo uses controls but not subtree queries. It previously included
the counter store because those controls imported a runtime function
from it to report transitions. The boundary now owns that calculation.
The store is absent from the demo and the lightweight reporter shrinks by
416 units, a combined reduction of **3,493**. A new bundle check rejects
the store without a subtree scope; a render test checks focus and hover
delivery through nested scopes. The remaining **5,407** over the last
green build stays counted. The refreshed ceiling of **562,000** leaves
2,591 units and still rejects the pre-fix bundle.

Android production remains a separate minified, non-development build
(`pnpm --filter @hozo/example-native-demo run measure:production`):

| Android production output | Before raw / gzip bytes | After raw / gzip bytes |
| --- | ---: | ---: |
| Full demo | 1,113,480 / 275,134 | 1,112,160 / 274,722 |
| Hozo increment for the matched screen | 5,998 / 1,331 | 5,998 / 1,331 |

The matched screen and its 8,000 raw / 3,000 gzip ceilings are unchanged.
These are bundle measurements, not device startup or frame-time results.

## 555,000: Native text metrics (#2285)

Measured on Windows on 2026-11-26 at main `f139b36e`, with a rebuilt native
addon and fresh workspace builds. The Pages deploy had been red since
`e7d5ebc2` (#2285): the development check rejected **552,009** against
550,000. Following the maintainer's standing allowance to accept measured
growth, the ceiling increases by 5,000 to **555,000**, leaving 2,991.

The module count is unchanged at 155, so no new leaf or barrel arrived; the
+4,724 is inside existing modules, from the Native Text work that resolves
percentage, em and relative line heights and tracking against a resolvable
font size (#2285 and the commits leading to it). The production increment
gate was not touched.

| Current package | 550,000 refresh | Now | Change |
| --- | ---: | ---: | ---: |
| patterns | 127,672 | 128,587 | +915 |
| form | 110,560 | 110,560 | 0 |
| engine | 88,352 | 90,465 | +2,113 |
| primitives | 75,241 | 76,240 | +999 |
| behaviors | 59,430 | 60,127 | +697 |
| semantics | 37,481 | 37,481 | 0 |
| core | 18,060 | 18,060 | 0 |
| typography | 16,096 | 16,096 | 0 |
| rn-compat | 9,432 | 9,432 | 0 |
| native | 4,961 | 4,961 | 0 |
| **Total** | **547,285** | **552,009** | **+4,724** |

## 550,000: refresh after runtime and owner-contract changes

Measured on Windows on 2026-11-20 after synchronizing to main `1b655da6`,
with one logical CPU at Normal priority, a rebuilt native addon and fresh
workspace builds. The Table diagnostic lives in another example and is not
in this Native demo's bundle. The development check rejected **547,285**
against 545,000. Following the maintainer's standing allowance to accept
measured growth, the ceiling increases by 5,000 to **550,000**, leaving 2,715.
The original `module.length` metric is preserved (UTF-16 code units).

This is +9,574 against the recorded 537,711 default below, across 155 current
Hozo modules. Since that baseline, the runtime has changed for owner
contracts, authored/spread style edges and development diagnostics. One
new leaf present in this bundle, `engine/inline-edges`, contributes 840;
the remainder of the aggregate change is in existing leaves. No historical
bundle was rebuilt for this observation, so this is not a per-change cost
attribution. The separate no-facade-barrel check passed before changing the
ceiling. The matched production-screen limit remains 8,000 raw / 3,000 gzip.

| Current package | Development metric |
| --- | ---: |
| patterns | 127,672 |
| form | 110,560 |
| engine | 88,352 |
| primitives | 75,241 |
| behaviors | 59,430 |
| semantics | 37,481 |
| core | 18,060 |
| typography | 16,096 |
| rn-compat | 9,432 |
| native | 4,961 |
| **Total** | **547,285** |

Retained locally in `artifacts/table-windowing/development-module-census.json`
and `native-demo-synced.log`. The complete Native demo check then passed,
including its Canvas bundle and unchanged production increment gate:

| Android production output | Raw bytes | gzip bytes |
| --- | ---: | ---: |
| Application | 1,107,546 | 273,288 |
| Matched Hozo screen | 895,192 | 216,335 |
| Matched React Native screen | 889,194 | 215,004 |
| **Hozo increment** | **5,998** | **1,331** |

The theme check now examines the complete compiled App module. An unused
candidate-map entry, `border-box` with `hozo-unresolved:box`, had made the
whole-bundle negative check fail while the App's styles were fully resolved.
The positive spacing/brand checks are scoped to the App too; a candidate
elsewhere cannot conceal a missing App style. Regression tests retain both
failure directions and the earlier long-module case. Candidate provenance
and cleanup remain [#2127](https://github.com/iray-tno/hozo/issues/2127).
Full output is retained in `artifacts/table-windowing/native-demo-verified.log`.

## 545,000: Native text inheritance by default (#2049)

Measured on Windows on 2026-11-18. The maintainer approved raising the
development allowance from 530,000 to **545,000** when
[decision 013](../decisions/013-text-inheritance-compiled-where-visible.md)
became the Native default. Same metric and commands as below. The comparison
is the same tree with `nativeTextInheritance: 'compiled'` in
`examples/native-demo/metro.config.js`.

| Development output | Hozo metric |
| --- | ---: |
| iOS, `'compiled'` | 526,338 |
| iOS, default (`'unified'`) | 537,711 |
| Android, default | 537,719 |

The +11,373 is all new modules; no existing module changed size:

| Module | Metric |
| --- | ---: |
| `primitives/inherited-leaves.native` (reader and scope) | 4,378 |
| `engine/text-inheritance` (the two contexts) | 2,687 |
| `primitives/inherited-text-scope` (scope provider) | 1,323 |
| `engine/generated/text-inheritance-protocol` | 1,117 |
| `core` and `primitives` forwards for `inherited-leaves` | 1,426 |
| `engine/generated/text-size-context` | 442 |

The reader and scope were first emitted from RFC 006's `inherited-text`
module, which also loads its whole-component reader and style validation:
+14,014. A module of their own took that to +11,171 (+11,373 once the reader is marked as a pressable label). This leaves 7,289 on iOS.

All packages were rebuilt before both measurements. An earlier attempt read 519,146 for `'compiled'` because @hozo/engine's `dist` was stale. It was missing 6,980 of `class-resolver` that `main` already has.

The production increment stays under its own ceilings (8,000 raw, 3,000 gzip):

| Production, Android | `'compiled'` | default |
| --- | ---: | ---: |
| Full acceptance app, raw / gzip | 1,098,852 / 271,826 | 1,104,570 / 272,773 |
| Hozo increment for the matched screen, raw / gzip | 1,873 / 497 | 6,293 / 1,438 |

## 530,000: feature growth (#1737)

Measured on Windows on 2026-11-10 with one logical CPU at Normal priority.
The maintainer approved accepting feature growth for
[#1737](https://github.com/iray-tno/hozo/issues/1737). The development
Hozo-module allowance increases from 510,000 to **530,000**.

## Scope and measurement

The existing development gate sums JavaScript `module.length` over Metro
modules whose debug names identify workspace `packages/`, excluding
`node_modules`. Its historical "bytes" metric is UTF-16 code units rather
than UTF-8 file bytes. This update preserves that metric and compares the
same quantities across the retained baselines and fresh builds.

Fresh builds used main `0c707f5f`, a rebuilt native addon and rebuilt workspace
packages. The Metro commands reset the transform cache:

```sh
pnpm --filter @hozo/compiler build:native
pnpm exec turbo run build --filter='./packages/*'
pnpm --filter @hozo/example-native-demo exec node scripts/bundle.mjs
pnpm --filter @hozo/example-native-demo exec node scripts/check-bundle.mjs
pnpm --filter @hozo/example-native-demo exec node scripts/bundle.mjs --platform android --out budget-android.bundle
```

The old 510,000 gate rejected the fresh iOS result before the ceiling changed.
The retained last accepted census comes from `cb0e9c83`; the original #1737
bundle comes from `324d8727`. No historical dependency installation or rebuilt
historical source is substituted for those saved measurements.

| Development output | Hozo metric | Modules | Actual UTF-8 Hozo bytes | Whole bundle UTF-8 bytes |
| --- | ---: | ---: | ---: | ---: |
| Accepted baseline `cb0e9c83`, iOS | 505,291 | 146 | Not retained | Not retained |
| Original issue `324d8727`, iOS | 514,356 | 147 | 514,444 | 4,737,580 |
| Current `0c707f5f`, iOS | 515,116 | 147 | 515,204 | 4,738,296 |
| Current `0c707f5f`, Android | 515,124 | 147 | 515,212 | 4,754,606 |

The new allowance leaves **14,884** on iOS and **14,876** on Android. The
check still rejects the boundary itself (`< 530_000`). The independent barrel,
whole-bundle, binding, style/theme and production-increment checks remain in
place. The allowance accepts measured development code growth.

## Attribution against the accepted baseline

The iOS delta is **+9,825** (+1.94%). Every module is matched by its normalized
debug path, including additions and removals; module deltas sum exactly to the
package totals below.

| Package | `cb0e9c83` | `0c707f5f` | Delta |
| --- | ---: | ---: | ---: |
| patterns | 120,981 | 127,505 | +6,524 |
| form | 100,313 | 102,993 | +2,680 |
| behaviors | 58,961 | 59,430 | +469 |
| primitives | 69,462 | 69,622 | +160 |
| engine | 70,298 | 70,292 | -6 |
| semantics | 37,483 | 37,481 | -2 |
| Other four packages | 47,793 | 47,793 | 0 |
| Total | 505,291 | 515,116 | +9,825 |

The largest module changes explain the growth:

- Generated pattern slot constants add 5,217; the former non-control constants
  module is removed (-725). These are the owner-profile constants introduced
  by `d81a0619`, replacing component-local facts.
- Generated form owner constants add 2,030, with calendar (+375), time-picker
  (+190) and class-fact (+85) changes. `b25a1e3e` and `320f2e0b` introduced the
  shared button/calendar profiles.
- ColorPicker rules add 1,185 and its Native component adds 375 for contrast,
  RTL marker/gradient behavior and Native gradient output (`205b7a66`,
  `82c24723`, `7e7ef36d`).
- Native Dialog adds 593 for its heading name, backdrop press and scrim child
  handling (`fd2f7613`, `1585408e`, `920b3bdc`).
- Native text-child handling adds 478 for text normalization through React
  Fragments; foundation adds 167 for Button accessibility-state forwarding and
  disabled-state merging. Smaller changes and reductions complete the totals.

Both fresh platforms have zero watched re-exporting barrels. No runtime
implementation changes are part of this allowance update.

## Separate production measurement

```sh
pnpm --filter @hozo/example-native-demo exec node scripts/measure-production.mjs
```

The existing minified, non-development Android measurement passed:

| Production output | Raw UTF-8 bytes | gzip bytes |
| --- | ---: | ---: |
| Full acceptance app | 1,094,939 | 270,551 |
| Matched Hozo screen | 891,067 | 215,501 |
| Matched Native screen | 889,194 | 215,004 |
| Hozo increment for the matched screen | +1,873 | +497 |

The matched screens exercise the same small UI; their delta does not price
every runtime-backed component in the acceptance app. The independent production
ceilings remain 8,000 raw / 3,000 gzip bytes of additional Hozo code. Development
module growth is not presented as a change in this production increment.

## Validation and limits

`pnpm lint` passed. The first root test run found a stale local WASM artifact
from October 28; rebuilding it with `pnpm build:wasm` made binding parity pass
9/9 without changing source or assertions. The subsequent root `pnpm test`
passed 41/41 package tasks, packing for 24 packages, 149/149 publishing checks,
and the Native demo's development, Canvas and production gates.

That run then failed Landing's stale `peer-checked:` verdict assertion,
tracked in [#1871](https://github.com/iray-tno/hozo/issues/1871). With all tracked
files restored to unmodified main, the same built landing output reproduced
the failure. The direct StyleX continuation passed. The direct component audit
failed on a closed Google Analytics POST at radio-group: 8 pages passed,
1 failed and 32 were not visited. This separate occurrence is tracked in
[#1872](https://github.com/iray-tno/hozo/issues/1872); the original failure and
request receipt remain failed results.

Remaining integration, with Landing excluded, passed 34/34 tasks in
11m47.968s (29 cached), including both Native Showcase exports, Storybook's
297 tests, 206 axe cases, 103 appearance checks and shared interactions.
`pnpm docs:check` passed. This is not a claim that the full root test is green.

## Retained receipts

Fresh bundles, module census/deltas, old-gate failure and production logs are
under `artifacts/native-budget-1737/`. The accepted census is retained in
`artifacts/native-budget-expansion/module-sizes.json`, SHA-256
`e32ba54c91d28c82d6a5ee6237ef01b97bc3212642760288f32ee7cbe01f23fc`.
The original issue bundle is retained under
`artifacts/audit-preparation-root-cause/native-baseline.bundle.js`.
