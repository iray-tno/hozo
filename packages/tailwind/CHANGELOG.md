# @hozo/tailwind

## 0.10.1

## 0.10.0

## 0.9.0

## 0.8.0

## 0.7.0

## 0.6.0

## 0.5.1

## 0.5.0

### Patch Changes

- [#1996](https://github.com/iray-tno/hozo/pull/1996) [`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e) Thanks [@iray-tno](https://github.com/iray-tno)! - Preserve an absolute leading register supplementing a theme text colour in generated Web and Native runtime candidates.

- [#1723](https://github.com/iray-tno/hozo/pull/1723) [`fb83851`](https://github.com/iray-tno/hozo/commit/fb8385140207869e725b86f9f5ed5cbf3af22f16) Thanks [@iray-tno](https://github.com/iray-tno)! - Preserve Web CSS variable references for the standard Tailwind color palette and colors declared with @theme default, so selectors can override their values at runtime.

- [#1703](https://github.com/iray-tno/hozo/pull/1703) [`429a4a3`](https://github.com/iray-tno/hozo/commit/429a4a37b1d0a6a1f4163fefb163a04acfd17657) Thanks [@iray-tno](https://github.com/iray-tno)! - Keep Web color utilities connected to project-defined Tailwind theme variables, including opacity-modified colors. CSS selectors can change those colors at runtime. For projects that only read the theme at build time, the declared color becomes the CSS fallback.

- [#1730](https://github.com/iray-tno/hozo/pull/1730) [`0d563a1`](https://github.com/iray-tno/hozo/commit/0d563a19906a05f09634672053495b4a2a80ae89) Thanks [@iray-tno](https://github.com/iray-tno)! - Deliver referenced Web theme declarations and their variable dependencies at the root scope. Runtime theme switches now update ordinary aliases in builds that read the theme entry without bundling it. Inline and reference-only theme modes keep Tailwind's variable-resolution behavior.

- [#1825](https://github.com/iray-tno/hozo/pull/1825) [`334a38d`](https://github.com/iray-tno/hozo/commit/334a38d7b04ca36a4d91288bf0049d172ee3141f) Thanks [@iray-tno](https://github.com/iray-tno)! - `shadow-<name>` now draws the theme's `--shadow-<name>` when the theme defines one, before a colour of the same name, as Tailwind does. `@hozo/ui`'s `shadow-hozo-surface` -- on Card, BottomSheet, Calendar and CodeBlock -- used to compile to a shadow colour with no shadow, drawing nothing on Web or Native. The ordering policy is now `scalar-order-v36`.

- [#1732](https://github.com/iray-tno/hozo/pull/1732) [`546139a`](https://github.com/iray-tno/hozo/commit/546139ae6ff8c1575e346e15a31e2916fb6f9e16) Thanks [@iray-tno](https://github.com/iray-tno)! - `font-sans`, `font-serif` and `font-mono` now follow the project's `--font-*` theme tokens instead of always compiling to Tailwind's default stacks. On Web they write `var(--font-mono)`, as Tailwind does, and the variable is delivered with the project's value. An `inline` theme token is written out. Native gets the token's value. Without a theme, the default stacks are unchanged.

## 0.4.0

### Minor Changes

- [#1655](https://github.com/iray-tno/hozo/pull/1655) [`6d7b200`](https://github.com/iray-tno/hozo/commit/6d7b2001be9bc9093da5bee389f929c7a94e381e) Thanks [@iray-tno](https://github.com/iray-tno)! - `dark:` and paired `--dark` theme tokens now follow the project's own `@custom-variant dark (...)` on Web. Before, they always compiled to `@media (prefers-color-scheme: dark)`, so a site with a theme switch could not reach Hozo's output. Tailwind already honoured the variant for the classes it generates, which left one `dark:` following two rules on the same page. `loadTheme` reads the variant into the new `darkSelector` theme field, and the Web backend emits dark rules under that selector, or under that at-rule if the variant is one. Projects that do not declare the variant get the same output as before. React Native is unchanged.

### Patch Changes

- [#1111](https://github.com/iray-tno/hozo/pull/1111) [`0413a61`](https://github.com/iray-tno/hozo/commit/0413a61d029b3dd5dcdb48ef7f4d268fcb0a3089) Thanks [@iray-tno](https://github.com/iray-tno)! - The injected base layer no longer ships Tailwind's `--theme()` calls, which browsers drop. `html` gets its sans-serif stack and `code`/`pre` their monospace stack again, instead of the browser's default serif.

## 0.3.0

### Minor Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the compiler-owned `@hozo/compiler/analysis` entry and project-aware migration analysis. The audit records canonical lowering diagnostics, authored locations or explicit unmapped locations, source/binding provenance, React Native import/tag/reference/value rewrite journals, project facts and stage timings rather than reconstructing compiler decisions from output alone.
  
  The CLI discovers nonempty `src/` and `app/` layouts, falls back to the checkout root, accepts repeated source/include/exclude selections and inventories JS/TS separately from imported context modules. Interactive stdout is Markdown; piped stdout remains JSON, with explicit format/output overrides. Bluesky-specific ALF checks remain in the corpus measurement path, not the generic report.
  
  Static theme, preflight assumptions, platform-scoped StyleX imports, installed/local tsconfig presets and supplied font-registration facts can inform analysis. Executable CSS configuration and remote stylesheets are reported as not assessed, never executed; missing and invalid context is not treated as successful absence. Baseline comparison distinguishes compatible comparisons from unassessed context and can fail CI on current errors or new error findings.
  
  **Report consumers must migrate to JSON schema 3.** Older baselines cannot supply a schema-3 semantic comparison. A clean compiler audit still does not prove production dependency removal, runtime behavior, Native Metro preparation or device font availability. See the migration-audit README for the supported facts and comparison boundaries.

### Patch Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Compile project-defined Tailwind animations and their keyframes for both backends, including keyframes needed by dynamic class candidates. StyleX conditions inside property values now reach the shared condition model.
  
  Extend Native negated conditions across supported environment, breakpoint, pixel-width, container, prop, sibling and interaction predicates. Link states use the existing interaction owner, descendant focus-visible follows that owner, and independent transform resets and runtime-state transform families compose without losing their other transform entries. Unsupported predicates are still diagnosed, not assumed false.
  
  Respect project radius tokens and built-in radius overrides, discover runtime candidates in quoted class arrays, and preserve separate Native style keys for ternary branches. Caller classes override a component's resting look while explicit state classes retain their precedence. On Web, fallback candidate rules stay below authored Tailwind utilities, and conditional class selection reaches elements that remain components.
  
  Native line-breaking utilities that cannot be represented now warn instead of failing the build. This does not implement Android/CJK line-break controls that React Native does not expose.

## 0.2.0

- Resolve chained theme aliases and paired `--dark` colour tokens for static Web/Native output.
- Carry project `@keyframes` / animation theme definitions into Native lowering. Runtime-resolved Native classes still do not gain static dark conditions.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.
