# @hozo/tailwind

## 0.14.0

## 0.13.0

### Patch Changes

- [#3248](https://github.com/iray-tno/hozo/pull/3248) [`2130bc5`](https://github.com/iray-tno/hozo/commit/2130bc55687a67935f3eb2ad1f53a0bfb6170c96) Thanks [@iray-tno](https://github.com/iray-tno)! - Read the class names Tailwind 4 still compiles but no longer lists: `flex-grow`, `flex-shrink-0`, `break-words`, `overflow-ellipsis`, `decoration-slice`, `bg-left-top`, `object-left-top` and the like. On React Native they were dropped without a word. `grow-3`, `shrink-2` and `aspect-4/3` are read as well.
  
  `max-w-screen-md` is read too, as the width of the project's `--breakpoint-md`.
  
  `TAILWIND_ORDER_AS_WRITTEN` is no longer reported for two classes under one arbitrary variant that are already in Tailwind's order, as in `[&>a]:p-1 [&>a]:ps-3`; a `Chip` from `@hozo/ui` gave that warning twice in every app.

- [#3257](https://github.com/iray-tno/hozo/pull/3257) [`99b4822`](https://github.com/iray-tno/hozo/commit/99b482211e5e3ccf6875574ed8f0891f147c5624) Thanks [@iray-tno](https://github.com/iray-tno)! - `md:`, `max-md:` and `container` follow the project's own `--breakpoint-*`, on Web and React Native. A project with `--breakpoint-md: 40rem` had `md:` switch at Tailwind's 768px, with no warning.
  
  A breakpoint the project adds, such as `3xl:`, is compiled too, also from a class list resolved at run time on Web, and `container` stops at it.

- [#3258](https://github.com/iray-tno/hozo/pull/3258) [`c0d6549`](https://github.com/iray-tno/hozo/commit/c0d6549545320b9e2a167e53f76507cbc8c78c9c) Thanks [@iray-tno](https://github.com/iray-tno)! - `max-w-md`, `basis-md`, `columns-md`, `@md:` and the other names on the container scale follow the project's own `--container-*`, on Web and React Native. A project with `--container-md: 10rem` got Tailwind's 448px, with no warning.
  
  A size the project adds is compiled too, such as `max-w-page` and `@page:p-4`. One that is not a number of pixels, such as `--container-md: 60ch`, is used as written on Web. On React Native a size in `ch` is estimated from the font size, and one nothing can resolve there is refused, as every size in `ch` is for `@md:`.

## 0.12.0

## 0.11.0

### Minor Changes

- [#2994](https://github.com/iray-tno/hozo/pull/2994) [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the variants `ios:`, `android:`, `native:` and `web:`, with the names NativeWind uses: `p-4 ios:pt-6 web:max-w-xl`. They stack with other variants, `not-ios:` works, and they win over the same class without a variant whichever is written first. A class for another platform is left out of the build and causes no warning there. Before, these classes did nothing. A project with a `@custom-variant` of its own under one of these names now gets Hozo's meaning on the elements Hozo compiles.

- [#3005](https://github.com/iray-tno/hozo/pull/3005) [`f822716`](https://github.com/iray-tno/hozo/commit/f8227164bd47e4e8441a6651646e50c9f48f8639) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `ps-safe`, `pe-safe`, `ms-safe`, `me-safe`, `start-safe` and `end-safe`, with their `-or-` and `-offset-` forms, and `h-screen-safe`, `min-h-screen-safe` and `max-h-screen-safe`. The first six follow the direction of the text: `ps-safe` is the left inset, and the right one in a right-to-left layout.

- [#2995](https://github.com/iray-tno/hozo/pull/2995) [`d9c78f0`](https://github.com/iray-tno/hozo/commit/d9c78f049fbaeb86ddeeacb3d5c9a083fd99c2d3) Thanks [@iray-tno](https://github.com/iray-tno)! - Add safe-area classes on both platforms, with the names NativeWind and `tailwindcss-safe-area` use: `p-safe`, `pt-safe`, `pb-safe-or-4` (the inset, and at least `4`) and `bottom-safe-offset-2` (the inset, and `2` more), for padding, margin and offsets. Before, they did nothing.
  
  On React Native, Tailwind's own spelling now works on more than padding: `mt-[env(safe-area-inset-top)]` and `bottom-[env(safe-area-inset-bottom)]` failed the build, and so did `pt-[max(env(safe-area-inset-top),1rem)]`. A padding that wins over an inset on the Web, as in `pt-[env(safe-area-inset-top)] pt-4`, now wins there too; before, the inset always did.
  
  On the Web, `--spacing(4)` inside a longer expression is written as pixels, as `p-4` is, so it no longer needs `--spacing` to be on the page.

- [#2986](https://github.com/iray-tno/hozo/pull/2986) [`4cc067c`](https://github.com/iray-tno/hozo/commit/4cc067c1d906edac364d739dd877d4c9ffd3e689) Thanks [@iray-tno](https://github.com/iray-tno)! - A theme that points at variables set in `:root` and `.dark`, as shadcn/ui's does, now works on React Native. Hozo read `@theme` alone, so `bg-primary` over `--color-primary: var(--primary)` had no colour there, in light or dark mode. A dark block may be `.dark`, `[data-theme=dark]` or `prefers-color-scheme: dark`.
  
  On both platforms, a radius made from such a variable, like `calc(var(--radius) * 0.8)`, is worked out from the project's value. It fell back to Tailwind's default before, so `@hozo/ui` inside a shadcn/ui project had nearly square corners.
  
  A theme colour that is transparent in part keeps its alpha on React Native, and a project's own `--shadow-*` no longer loses the letter "s" from its value, which broke `inset`.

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
