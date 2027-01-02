# Contributing

Hozo compiles React Native components and Tailwind classes ahead of time, and
most of what makes that hard is invisible from a diff. This document is the set
of things a newcomer would otherwise learn by breaking them.

Changes land through pull requests. `main` is protected; nothing is pushed to it
directly.

A security problem is the exception to working in public: report it as
[SECURITY.md](SECURITY.md) describes, not in an issue or a pull request.

## The shape of the repository

| | |
| --- | --- |
| `crates/` | The compiler, in Rust. `hozo_ir` is the intermediate representation everything else agrees on; `hozo_parser` reads JSX and Tailwind classes into it; `hozo_web` and `hozo_native` lower it; `hozo_cache` backs the project-wide class scan; `hozo_napi` exposes the result to Node; `hozo_wasm` binds it for the browser. The five library crates are published to crates.io at the npm packages' version; the two bindings are not, since npm is how they ship. |
| `packages/` | The published surface, in TypeScript. `@hozo/compiler` loads the native addon, `@hozo/core` is the zero-setup facade over the component packages and owns no implementation, `@hozo/primitives` owns the canonical components, `@hozo/patterns` provides stateful accessible widgets over the headless `@hozo/behaviors`, `@hozo/engine` is what compiled output calls at run time, and `@hozo/ui` is the styled component library, shipped as source. Around them sit the build integrations (`vite`, `next`, `metro`, `storybook`), opt-in domains (graphics, media, maps, forms, navigation, React Native migration) and renderers (`a2ui`, `nitro-ui`). Every package is in the list below, and the docs' [Packages](https://iray-tno.github.io/hozo/docs/reference/packages/) page gives each one's status. |
| `packages/tailwind-conformance/` | Not a package anyone installs. It is the evidence: Hozo's output compared against Tailwind's own engine, over a denominator derived from that engine rather than written by hand. |
| `apps/` | Web applications. `landing` is the website: the documentation (`src/content/docs/`), the in-browser WASM REPL, the conformance matrix, and `llms.txt`. |
| `examples/` | Demo apps and probes. Several are also tests: the Storybook catalogue is audited with axe, the Native demos run on an emulator and a simulator, and the screen-reader suite reads the catalogue with NVDA and VoiceOver. |
| `docs/proposal.md` | Where the project is going. |
| `docs/decisions/` | Questions already settled, with the evidence. Read the relevant record before reopening one. |
| `docs/rfcs/` | Technical specifications, API proposals, and assistive technology (AT) verification matrices. |

### Every directory

Generated from the directories that exist and what each one says about
itself (`pnpm docs:layout`).

<!-- generated: repository-layout -->

```
packages/
  a2ui/                               DOM-free A2UI v1.0 renderer and unified Basic + @hozo/ui semantic catalog for Web and React Native.
  behaviors/                          Hozo's accessibility and internationalisation behaviours (FocusScope, RovingFocus, LiveRegion, Portal, DismissableLayer, FloatingPositioner), shared by Web and React Native.
  canvas/                             A declarative Canvas scene for Hozo, rendered by Canvas 2D on Web and Skia on React Native.
  charts/                             Accessible Bar and Line charts for Hozo on Web and Native: one tab stop, a live region, and a table of the data.
  cli/                                The `hozo` command: one entry point for Hozo's command-line tools.
  commit-graph/                       A commit history with its branches and merges drawn beside it, for Web and React Native.
  compiler/                           JS-facing entry point for the Hozo Rust compiler (TSX analysis, Hozo IR, Web/Native lowering, diagnostics).
  core/                               Zero-setup facade over Hozo's canonical authoring packages.
  create-hozo/           create-hozo  — Scaffold a new Hozo app in one command (npm create hozo@latest).
  engine/                             Runtime fallback for genuinely dynamic styles, interactive behavior, and accessibility behavior.
  form/                               Accessible universal form and date-selection components for Hozo applications.
  maps/                               Interactive MapLibre maps on Web and Native from one description, with a list a screen reader can walk.
  media/                              Universal video and audio playback with shared controls and platform-owned engines.
  metro/                              Metro integration for the Hozo compiler (Native lowering backend).
  native/                             Hozo's optional native module: the accessibility capabilities React Native does not expose to JavaScript.
  navigation/                         Router-agnostic universal navigation for Hozo links and destination-bearing controls.
  next/                               Next.js integration for the Hozo compiler (Web lowering backend).
  nitro-ui/                           Experimental: compiles Hozo components for NitroUI (nitro-ui-renderer 0.8.0). Emits no accessibility props yet.
  patterns/                           Accessible composite UI patterns for Hozo applications.
  primitives/                         Canonical universal UI primitives for Hozo applications.
  rn-compat/                          Optional React Native compatibility APIs for incrementally migrating applications to Hozo.
  semantics/                          Universal landmarks, document sectioning, and semantic page structure primitives for Hozo.
  storybook/                          Zero-config Storybook Vite preset for Hozo.
  svg/                                Universal SVG primitives for Hozo, backed by browser SVG and react-native-svg.
  tailwind/                           Tailwind integration for Hozo's Style IR.
  tailwind-conformance/               Differential test: compares Hozo's compiled CSS against the real Tailwind engine's output, per utility.
  test-reporter/                      JUnit normalization and Allure 3 test report generator for Hozo
  three/                              Projects Three.js scenes into portable Hozo Canvas scenes.
  typography/                         Universal typography, semantic text formatting, and accessible CJK ruby primitives for Hozo.
  ui/                                 A styled component library for Hozo, shipped as source and compiled by your own build.
  vite/                               Vite integration for the Hozo compiler (Web lowering backend).
  webview/                            Universal embedded web content for Hozo: an iframe on the Web and react-native-webview on Native.

crates/
  hozo_cache/     Build cache for Hozo's candidate-class scan, with a swappable backing store.
  hozo_ir/        Platform-independent intermediate representation shared across the Hozo compiler pipeline.
  hozo_napi/      Node native binding exposing the Hozo compiler to JS build tooling.
  hozo_native/    Hozo IR to React Native primitive/StyleSheet lowering (Native backend).
  hozo_parser/    TSX analysis and Style IR construction.
  hozo_wasm/      WebAssembly binding exposing the Hozo compiler to a browser.
  hozo_web/       Hozo IR to DOM/CSS/ARIA lowering (Web backend).

apps/
  landing/    Landing site, interactive REPL playground, and the live conformance matrix.

examples/
  a2ui-spike/              @hozo/example-a2ui-spike              — Phase 1 A2UI v1.0 renderer spike over @hozo/ui on Web and Native (#2251).
  astro-demo/              @hozo/example-astro                   — Astro, with static components and an island.
  expo-router-demo/        @hozo/example-expo-router-demo        — Real Expo Router type and production-export fixture for @hozo/navigation.
  expo-ui-controls-spike/  @hozo/example-expo-ui-controls-spike  — Selective native controls adapter and verification harness pairing HozoNativeControlsProvider with @expo/ui@58.2.1 SwiftUI and Jetpack Compose controls (#2529 Track A-2).
  expo-ui-spike/           @hozo/example-expo-ui-spike           — Spike harness measuring hozo_ir compatibility against @expo/ui@58.2.0 SwiftUI and Jetpack Compose contracts (#2529).
  github-dashboard/        @hozo/example-github-dashboard        — Review public GitHub pull requests by agent and workflow status on Web, Android and iOS.
  login-demo/              login-demo                            — Phase 0 benchmark app -- exercises @hozo/core through @hozo/vite end to end.
  maps-native-probe/       @hozo/example-maps-native-probe       — Android emulator and iOS simulator probe for @hozo/maps over @maplibre/maplibre-react-native (RFC 022).
  native-demo/             @hozo/example-native-demo             — React Native example, and the end-to-end check that a Hozo source survives a real Metro bundle.
  native-showcase/         @hozo/example-native-showcase         — Expo development app with on-device React Native Storybook and shared Hozo demos.
  next-demo/               @hozo/example-next                    — Next.js, on both bundlers.
  nitro-ui-spike/          @hozo/example-nitro-ui-spike          — Spike harness measuring hozo_ir compatibility and Rolldown lowering for NitroUI v0.8.0 (#2532).
  screen-readers/          @hozo/example-screen-readers          — Real screen readers, NVDA and VoiceOver, reading the Storybook catalogue through Guidepup.
  showcase/                @hozo/example-showcase                — Platform-neutral demo bodies shared by Web and Native Storybook hosts.
  storybook-demo/          @hozo/example-storybook               — Storybook, audited against axe-core in CI.
  tanstack-start-demo/     @hozo/example-tanstack-start          — TanStack Start.
  testing-demo/            @hozo/example-testing                 — The code of the testing guide, run: Hozo components under Vitest, in jsdom and in a browser.
  three-chidori/           @hozo/example-three-chidori           — DOM-free Chidori-goshi weaving animation in Three.js, shown on the landing page through @hozo/three.
  three-common/            @hozo/example-three-common            — What the Three.js studies share: closed solids, DOM-free textures and the grain of wood.
  three-kanawa/            @hozo/example-three-kanawa            — DOM-free Kanawa-tsugi timber splice animation in Three.js, shown on the landing page through @hozo/three.
  three-kawai/             @hozo/example-three-kawai             — DOM-free Kawai-tsugite ring of timbers in Three.js, shown on the landing page through @hozo/three.
  three-kumihimo/          @hozo/example-three-kumihimo          — DOM-free Kumihimo braiding animation in Three.js, shown on the landing page through @hozo/three.
  three-kumiko/            @hozo/example-three-kumiko            — DOM-free Kumiko lattice animation in Three.js, shown on the landing page through @hozo/three.
  three-kumimono/          @hozo/example-three-kumimono          — Shared DOM-free Kumimono Three.js scene for the landing page and Native GPU probe.
  three-native-probe/      @hozo/example-three-native-probe      — Device probe for candidate Native GPU hosts used by @hozo/three.
  three-otemon/            @hozo/example-three-otemon            — DOM-free splice of a pillar at Osaka Castle in Three.js, shown on the landing page through @hozo/three.
  widget-codegen-spike/    @hozo/example-widget-codegen-spike    — Spike harness measuring purely declarative SwiftUI (WidgetKit) and Android Jetpack Glance code generation (#2529 Track B).

docs/
  README.md        guide to repository docs, generated snapshots and technical notes
  api/             committed public TypeScript API snapshots per package, generated
  components.md    @hozo/ui component props, slots and theme tokens, generated
  decisions/       settled questions, with the evidence behind them
  flaky-tests.md   known intermittent tests and their tracking issues
  measurements/    benchmarks, real-app audits, spikes and compiler-slice evidence
  primitives.md    every primitive and what it lowers to, generated
  proposal.md      the full design document (Japanese)
  releases/        release history audits
  rfcs/            technical specifications and AT verification matrices
```

<!-- /generated: repository-layout -->

## Setting up

Requires the Node and Rust versions [`.mise.toml`](.mise.toml) pins (Node 25
and Rust stable, the same as CI), and the pnpm version `packageManager` pins
in `package.json`. With [mise](https://mise.jdx.dev/), `mise install` sets up
Node and Rust. The published packages are also tested as a dependency on
Node 22 and 24 (`.github/workflows/packed-consumer.yml`).

```sh
pnpm install
pnpm --filter @hozo/compiler build:native   # the Rust addon, once
pnpm build
pnpm test                                   # JS suites + package packing
cargo test --workspace                      # Rust suites
pnpm typecheck
```

The pinned Bluesky corpus is also reproducible from a fresh checkout. The command acquires the
corpus at the exact commit recorded in the measurement, refuses an existing checkout at a
different commit, builds the compiler, writes an audit under `artifacts/measurements`, and compares
it with the committed baseline. It does not install the corpus dependencies:

```sh
pnpm measure:bluesky
```

For a separate accessibility audit of Bluesky, Expensify, Mattermost and Rocket.Chat,
run `pnpm measure:a11y`. See [scope and output](docs/measurements/a11y-corpus.md).

The publishing metadata for every package is generated by
`scripts/package-metadata.mjs`; `scripts/check-packages.mjs` re-derives it,
fails on drift, and then looks inside the tarballs `npm pack` would produce
to check every entry point is actually in them.

## Before you open a pull request

```sh
cargo fmt --all --check                     # if crates/ changed; `cargo fmt --all` to fix
cargo test --workspace                      # if crates/ changed
pnpm --filter @hozo/compiler build:native   # after any change under crates/
pnpm lint                                   # Biome; `pnpm lint:fix` to fix
pnpm test                                   # from the repository root
pnpm docs:check                             # the generated sections of the docs
```

Rust is formatted by rustfmt with its defaults, and CI's `lint` job fails on
any difference, as it does for Biome. The generated modules are
`#[rustfmt::skip]`; each says it is generated, and by which script, in its
first line. Regenerating one must not produce a diff (the style-slots test
compares `class_slots.rs` byte for byte), so the generator decides the
layout. Change the generator, not the file.

`pnpm test` is the same command CI runs (`pnpm test:serial` runs the same
steps one task at a time, for a machine shared with other work). Its package
build/test tasks, publishing checks and application integration tests must
all succeed. The final package check must report that every public package
packs correctly; the exact task/package counts grow as packages are added.

A test that fails without your change may be a known flake: see
[`docs/flaky-tests.md`](docs/flaky-tests.md) before chasing it.

If your change moves any conformance number, also run the audit and commit the
new snapshot. Build the addon in release first — the audit is almost entirely
that binary now, and it is the difference between 312 seconds and 48:

```sh
pnpm --filter @hozo/compiler build:native:release
pnpm turbo run report            # writes packages/tailwind-conformance/snapshot.json
pnpm turbo run report -- --check # what CI asserts
```

Switch back to `build:native` afterwards if you are returning to the edit-test
loop; the debug build is six times quicker to produce (1.9s against 12.8s) and
the JS suite runs at the same 120 seconds under either.

Little else differs between the two. A panic reports the same message and the
same file, line and column in both — `panic!` carries its location regardless
of the profile. Two things do differ. Release skips the one `debug_assert!`
(in `hozo_ir`'s attribute capture), so a copied source span that splits a
captured attribute fails loudly only in the debug build. And release does
not check integer overflow, which is theory here rather than practice: the
numeric work is `f64`, and an `as` cast truncates silently in both.

### The Native smoke

`test:native-smoke` opens two Expo apps' Android half with
[petasos](https://github.com/kazutoyo/petasos), which runs their JavaScript on
React Native's own engine, renderer and layout without an emulator, and
`test:native-smoke:ios` their iOS half. After a change to a Native component,
once the packages are built:

```sh
pnpm --filter @hozo/example-expo-router-demo test:native-smoke
pnpm --filter @hozo/example-expo-router-demo test:native-smoke:ios
pnpm --filter @hozo/example-github-dashboard test:native-smoke
pnpm --filter @hozo/example-github-dashboard test:native-smoke:ios
```

It needs Apple silicon macOS or Linux with glibc 2.39, and downloads about
60 MB the first time. CI runs Android on Linux and iOS on macOS: iOS works on
Linux too, but without Apple's fonts, so text has the wrong width there. The
tests are `e2e/*.e2e.ts` in each app, shared by both platforms; give one
`platforms` only when the other has no such thing, like the hardware back
button. Keep them to what a user would notice at once: a screen opens, a
control works, an overlay closes. A failure leaves a trace and a screenshot in
`.e2e/results/`.

It is not a device. It has no screen reader, no Kotlin or Swift and no GPU, so
it replaces none of the emulator and simulator workflows.

## Six things that will bite you

**`pnpm turbo run test` is not `pnpm test`.** The root script is
the package build/test/pack checks followed by publishing and integration
checks. `scripts/check-packages.mjs` is where a broken `exports` map surfaces;
running only the Turborepo tests skips this and the release checks and can
report green while CI is red. This has happened.

**`packages/*/package.json` is generated.** `scripts/package-metadata.mjs`
writes it and `scripts/check-packages.mjs` verifies it. Editing one by hand
passes every local test and fails CI at the last step. Change the generator.

**A stale addon makes a passing test a lie.** The JS side loads a compiled
`.node` file. Until you rebuild it, every JS test is measuring the previous
version of your Rust change — including the ones that pass.

**A raw source probe needs raw source cache inputs.** A test that reads or
bundles another package by filesystem path must include those paths in its
Turbo `test` task's `inputs`, alongside `$TURBO_DEFAULT$`. This includes local
helpers reached by the probe, not just its entry point. Do not add a production
dependency merely to make a test's cache change. Keep narrowly scoped probes
narrow (media reads Slider and its rules); a test that enumerates every
component package, such as class-name parity, legitimately needs all of them.
`scripts/turbo-source-inputs.test.mjs` guards the known source probes outside
Turbo. Add new probes there, and verify task hashes with `turbo --dry=json`.

**You cannot rebuild the addon while the audit is running.** On Windows the
running report holds the `.node` file open and the build fails with `EBUSY`.
Let the audit finish, or don't start it.

**The snapshot fails on improvement too.** `--check` compares every headline
number and rejects any change in either direction. A count that went up is a
fact that belongs in the diff of the commit that earned it, not a silent
upgrade.

## How this project knows things

The conformance suite exists because the alternative — a hand-written list of
cases someone thought of — measures the author's imagination rather than the
compiler. Every denominator here is derived from a system outside this
repository: Tailwind's own engine enumerates the utilities and variants, React
Native's type definitions decide which refusals are supportable, `aria-query`
supplies the roles and their required attributes.

Two consequences worth internalising.

**The numbers can move without a commit.** A Tailwind release changes the
denominator. That is why the audit also runs on a schedule.

**When a measurement and the thing measured disagree, suspect the
measurement.** In this repository's history that has been the right guess far
more often than not: a conformance check that could never have failed, a
diagnostic that pointed away from the correct answer, a probe that read the
wrong element. Before fixing a compiler defect a report found, confirm the
report is asking the right question.

A count of zero deserves the same suspicion. `silent: 0` looked like a clean
result for a long time and was in fact structurally impossible to fail; when it
was repaired it found 939 real cases.

## Commits and pull requests

Pull request titles are `type(scope): summary` and CI checks them, because the
title is what lands on `main` and several agents open pull requests here. The
types, the scopes, and the conventions for branches, issues and labels are in
[`AGENTS.md`](AGENTS.md); they apply to people as much as to agents.

The prefix is for sorting; the summary still has to say what is different
afterwards and, where there is room, what it cost or found —
`fix(core): refuse a length there is nothing to resolve, instead of calling it
zero`, not `fix: length handling`. No trailing period.

Keep unrelated repairs in their own commits. A formatting sweep mixed into a
behavioural change makes the behavioural change unreviewable.

## Publishing

Normal releases are deliberately credentialless. After the version pull
request is merged, a `v*` tag runs `.github/workflows/release.yml`; npm and
crates.io authenticate that workflow with short-lived OIDC credentials. Every
published npm package and crate must therefore trust `iray-tno/hozo` and the
workflow filename `release.yml` in its registry settings.

A registry cannot trust a name that does not exist yet. When the repository
adds a new public package, platform binding, or crate, run the manual
`bootstrap-publish` workflow for that exact name. It refuses existing, unknown,
and private targets and publishes only the requested identity using
`NPM_BOOTSTRAP_TOKEN` or `CARGO_BOOTSTRAP_TOKEN`. Afterwards delete the GitHub
secret, revoke the temporary registry token, and configure `release.yml` as its
Trusted Publisher: on crates.io immediately, on npm shortly before the next
release (below). Bootstrap is never a fallback for a broken normal
release: tokens bootstrap identities; OIDC publishes releases.

Bootstrap it after the version pull request merges and before pushing the tag, so
it is built from the commit the tag names and carries the release version. Earlier,
it would go out at the previous version and be installed beside the previous
release of the packages it depends on, which may not have what it needs:
`@hozo/a2ui` built from `main` before 0.8.0 imports `@hozo/ui/markdown`, which
`@hozo/ui@0.7.0` does not have. Until the tag publishes the rest, the new package
asks for versions npm does not have yet, so push the tag soon after. The release
skips a version already on npm (`scripts/skip-published.mjs`, and
`packages/compiler/scripts/publish-platform-packages.mjs` for the bindings).

**Wait until npm shows the new version before pushing the tag.** For a while npm
answers with a placeholder, `0.0.0-stage`, and 404 for the real version. It took
about a minute for `create-hozo` 0.12.0. A tag pushed in that time makes the
release upload the version again, and a refusal there would leave the packages
after it unpublished.

**npm drops a new Trusted Publisher that has not published within two days**
([npm's documentation](https://docs.npmjs.com/trusted-publishers)). A bootstrapped
package publishes next with the following release, so configure it on the day of
that release, before the tag, and select `npm publish` among its allowed actions:
`release.yml` runs that, and npm allows only `npm stage publish` by default.

npm plans to stop direct publishing with tokens that bypass 2FA on 2027-02-28
([announcement](https://github.blog/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/)).
`bootstrap-publish` depends on it for npm, so a new package after that date needs
`npm stage publish` and an approval on npmjs.com instead.

In the pull request, say what you measured. A claim that something works is
worth as much as the command that showed it.
