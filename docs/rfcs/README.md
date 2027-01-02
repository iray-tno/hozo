# Hozo RFCs

An RFC is the living specification of one area of Hozo: a component family,
a runtime behaviour, a compiler lowering or a build integration. It says what
the area does now: its API, how each platform lowers it, what has been
verified, and what is still missing. It changes with the code: a pull
request that changes an area's behaviour updates its RFC in the same
change.

An RFC does not argue for its choices at length. Where a choice took an
investigation that should not be repeated, the reasoning is a
[decision](../decisions/README.md), and the RFC links to it.

## RFC or decision

| | RFC | Decision |
|---|---|---|
| Unit | One area (charts, CodeBlock, the CLI) | One question (is a disabled control focusable?) |
| Says | What the area does now | Why the answer is what it is: evidence, rejected options, what would reopen it |
| Changes | Whenever the code does | Only when the judgment does, as an amendment or a new record |
| Read when | "What does this do?" | "Why is it like this, and may I change it?" |

When unsure where a sentence belongs:

1. **Would it need editing when the code changes?** A support table, an API,
   a status or a measurement belongs in an RFC.
2. **Would deleting it make someone redo an investigation?** Then it belongs
   in a decision, by the test in the decisions README.

A decision usually spans areas (decision 009 applies to every component),
so several RFCs link to one decision rather than each restating it.

## Numbers and lifecycle

Every RFC has a number, given when its file is created, never reused or
changed. A proposal is discussed in an issue titled `rfc: …`; it becomes a
file when work on it starts, or after the fact when the issue was the only
record of a design that shipped. Where that matters, the Status line says
so ("recorded after implementation"); the number does not.

- **Draft**: work has started; the design may still change.
- **Implemented**: shipped, with tests and documentation. An implemented RFC
  keeps being updated; "(initial slice)" or a list of gaps says what is not
  yet covered.
- **Superseded**: replaced by another RFC or a decision, which the Status
  line names.

## Index of RFCs

| # | Title | Target Domain / Package | Status | Tracking Issue |
|---|---|---|---|---|
| [001](001-universal-behaviors.md) | Universal Runtime Behaviors & Floating Positioning | Layer 2 (`@hozo/behaviors`) | **Implemented** | #156, #158, #211 |
| [002](002-universal-dialog.md) | Universal Dialog Component | Layer 3 (`@hozo/patterns`) | **Implemented** | #156, #167, #203 |
| [003](003-universal-navigation-and-links.md) | Universal Navigation, Links, Pressables & Router Adapters | Layer 1 & 2 (`@hozo/core`, `@hozo/navigation`, `@hozo/canvas`) | **Implemented** | #185 |
| [004](004-three-renderer-families.md) | Three.js Renderer Families | `@hozo/three` | **Implemented**; the follow-ups #595 and #596 are closed too | #574 |
| [005](005-universal-media.md) | Universal media: a shared playback contract, platform-owned engines | `@hozo/media` | **Implemented (first slice)**: playback, shared basic controls and inline timed captions | #147 |
| [006](006-native-text-inheritance.md) | Native text inheritance with a measured static fast path | Compiler, primitives, engine, typography and patterns | **Superseded** for the default by [decision 013](../decisions/013-text-inheritance-compiled-where-visible.md) | [#2049](https://github.com/iray-tno/hozo/issues/2049) |
| [007](007-canonical-tailwind-order.md) | One Tailwind ordering plan before platform lowering | Compiler, Tailwind, engine and build integrations | **Implemented** | #1230 |
| [008](008-window-splitter.md) | Window splitter | Behaviors, patterns, core and UI | **Implemented (initial slice)** | #1191 |
| [009](009-code-blocks.md) | Code blocks | Typography, patterns, core and UI | **Implemented (initial slice)**; a block with `maxHeight` windows its lines on Web and Native | #1189, #1380 |
| [010](010-one-styling-fact-model.md) | One styling fact model | Compiler, engine, component contracts and build integrations | **Draft**; junctions and evidence gate decided in [decision 012](../decisions/012-where-the-styling-workstreams-meet.md) | [#1458](https://github.com/iray-tno/hozo/issues/1458) |
| [011](011-hozo-cli.md) | One `hozo` command | New `@hozo/cli`; migration audit, compiler and navigation | **Implemented (steps 1–4)**; step 5 is measured on the release that ships step 1 | Not assigned |
| [012](012-hozo-add.md) | `hozo add`: an `@hozo/ui` component as project source | `@hozo/cli`, `@hozo/ui` | **Implemented** | Not assigned |
| [013](013-hozo-init.md) | `hozo init`: Hozo added to an existing project | `@hozo/cli`, `@hozo/compiler` | **Implemented** | Not assigned |
| [014](014-windowed-table.md) | Windowed Table | Patterns, core, semantics and primitives | **Implemented (declared-width, fixed-height slice)**; Native screen-reader speech is not yet verified on a device | [#1373](https://github.com/iray-tno/hozo/issues/1373), [#2130](https://github.com/iray-tno/hozo/issues/2130) |
| [015](015-charts.md) | Charts: a shared scale, layout and mark layer with thin SVG and Canvas renderers | New `@hozo/charts`; `@hozo/svg`, `@hozo/canvas`, `@hozo/semantics` | **Implemented (phase 1: Bar and Line on SVG)**; pie, donut, area, scatter and sparklines added | [#154](https://github.com/iray-tno/hozo/issues/154) |
| [016](016-native-pattern-state-styles.md) | Native pattern state styles: which pattern class props get interaction styles, and from which owner | Native compiler, patterns | **Implemented**; the supported pairs are listed in `hozo_native::pattern` | Not assigned |
| [017](017-otp-virtual-caret.md) | OTP virtual caret: where the drawn caret of a one-real-input field goes, and when it hides | `@hozo/patterns` | **Implemented** | #931 |
| [018](018-style-slot-contracts.md) | Style-slot contracts: one routing for a component's class props, and detection of unregistered ones | Compiler, patterns, UI | **Implemented (first slices)**; the slot catalog is now input F3 of [RFC 010](010-one-styling-fact-model.md) | #987 |
| [019](019-menu-popup-layer.md) | Menu popup layer: the popup goes to the top layer so a later stacking context cannot cover it | Behaviors, patterns | **Implemented** | #1035 |
| [020](020-compiled-tailwind-merge.md) | Compiled tailwind-merge: which `twMerge` and `cn` calls compile, and why the rest keep the real merger | Parser, compiler, Vite | **Implemented** for known arguments and a verified merger | #1676 |
| [021](021-tailwind-variants.md) | Tailwind variants: what compiles on Web and on Native, and what drives each on Native | Parser, Web and Native compilers | **Implemented**; the rules and why are [decision 003](../decisions/003-which-variants-hozo-compiles.md) | Not assigned |
| [022](022-maps.md) | Maps: MapLibre on Web and Native, Native style gaps diagnosed from the spec's own support table | `@hozo/maps` | **Implemented** on Web and Native; run on an Android emulator and an iOS simulator; physical device and spoken screen-reader checks remain in [#2637](https://github.com/iray-tno/hozo/issues/2637) | [#2620](https://github.com/iray-tno/hozo/issues/2620) (closed) |
| [023](023-sortable-list.md) | Sortable list: one `SortableList` on Web and Native, built on `useDrag1D`, without dnd-kit | `@hozo/behaviors`, `@hozo/patterns` | **Implemented** | [#2680](https://github.com/iray-tno/hozo/issues/2680) (closed) |
| [024](024-create-hozo.md) | `npm create hozo`: scaffold a new Hozo app from bundled templates in one command | `create-hozo` | **Implemented** (first npm publish via `bootstrap-publish.yml`) | [#3045](https://github.com/iray-tno/hozo/issues/3045) |
| [025](025-app-accessibility-report.md) | App accessibility review: scope, observations and human checks | `@hozo/cli` | **Draft** | [#3051](https://github.com/iray-tno/hozo/issues/3051) |
| [026](026-hozo-add-screens.md) | Copy a sign-in screen, settings or a searchable list with `hozo add` | `@hozo/cli` | **Implemented** | [#3049](https://github.com/iray-tno/hozo/issues/3049) |
| [027](027-package-stability.md) | Which packages are stable, and what 1.0 requires | Every published package | **Implemented**; section 6 is what 1.0 waits for | [#3050](https://github.com/iray-tno/hozo/issues/3050) |
| [028](028-a2ui-catalog.md) | Unified A2UI catalog (Basic Catalog + Hozo extensions) | `@hozo/a2ui`, `@hozo/cli`, `create-hozo` | **Implemented** (targeted for `0.14.0`) | [#3321](https://github.com/iray-tno/hozo/issues/3321) |

---

## RFC Template

When creating a new RFC, follow this general structure:

```markdown
# RFC [Number]: [Title]

- **Status**: Draft | Implemented | Superseded
- **Authors**: [Name]
- **Tracking Issue**: #[Issue Number]
- **Target Package(s)**: `@hozo/...`

## 1. Summary & Motivation
Brief explanation of the problem, why it matters across Web and React Native, and what this RFC accomplishes.

## 2. Architectural Design
High-level structure, layer placement (Layer 1 primitive vs Layer 2 behavior vs Layer 3 compound component), and component diagrams.

## 3. Compiler Contribution
What the compiler solves statically at build time (e.g. ID wiring, inert propagation, initial focus target resolution, style lowering).

## 4. API Specification
Exported components, props, hooks, and typescript types.

## 5. Platform Lowering
- **Web**: Semantic HTML5 markup, CSS classes, ARIA attributes, keyboard handling.
- **Native**: React Native / Fabric primitives, StyleSheet, accessibility props.

## 6. Accessibility Verification Matrix
Empirical assistive technology (AT) verification plan for real devices:

| Target Platform | Semantic Output | Expected AT Behavior | Automated speech | Verified (Human) |
|---|---|---|---|---|
| Web / Chrome + NVDA | `<role>` / ARIA | Expected announcement & keyboard flow | Which story `screen-readers.yml` reads, or Not covered | ⬜ |
| Web / Safari + VoiceOver | Semantic DOM / ARIA | Expected rotor & swipe flow | Which story `screen-readers.yml` reads, or Not covered | ⬜ |
| iOS + VoiceOver | RN Accessibility Props | Traps swipe focus, announces role | — | ⬜ |
| Android + TalkBack | RN Accessibility Props | Traps touch cursor, modal flag | What `native.yml`'s `talkback` job reaches by Tab, or Not covered | ⬜ |

Automated speech says which CI run hears this behavior, and how much of it. "Not covered" means a capture exists for the platform but reads nothing of this RFC; "—" means the platform has no speech capture at all, which is true of iOS VoiceOver. It never ticks the last column.
```
