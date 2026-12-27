# @hozo/next

<!-- generated: package-stability -->
> **Stable.** A breaking change comes only in a minor release, and the changelog says what to do about it. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

Wrap the config in `next.config.ts`; nothing else is needed:

```ts
import { withHozo } from '@hozo/next'

export default withHozo()
```

For a non-standard Tailwind entry, pass the same options as `@hozo/vite`:

```ts
export default withHozo({}, { css: 'src/theme.css' })
```

Any config you already have is preserved, including your own `webpack()`
and `turbopack.rules`.

## Both bundlers

Next 16 builds with Turbopack by default and still accepts
`next build --webpack`. Hozo registers the same loader with both — the two
differ in how they order it, not in what they ask of it:

- Turbopack takes it as a `turbopack.rules` entry.
- webpack takes it as a `module.rules` entry marked `enforce: 'pre'`.
  Without that mark it runs *after* SWC and is handed compiled JavaScript
  with no JSX left to lower.

## Where the project-wide work happens

The Vite plugin walks the project in `buildStart` and persists in
`buildEnd`. Turbopack has neither hook — a loader is the only place user
code runs — so the walk happens while `next.config.ts` is being evaluated
instead. That is once per build, before anything is compiled, which is what
`buildStart` means. The loader then rescans each module it is handed, so a
class written during `next dev` reaches the candidate stylesheet without a
restart.

The synchronous config API is unchanged. It also seeds ordering with static
class names, without adding those names to runtime candidate CSS. The async
loader owns a captured CSS/theme snapshot, compiler and preparation session
together in each worker. A ready module reuses that session; an incomplete
context retains the actual post-Canvas parse while its missing facts are
prepared. There is no second ordinary parse on that path.

The loader registers the stylesheet/import dependencies and absent discovery
entries with the bundler. On a subsequent invocation, changed dependency
metadata retires the matching compiler/session; completed old work cannot
overwrite replacement module CSS. Candidate reordering is awaited before
publishing, rather than a provisional write followed by an untracked Promise.
CSS bytes are validated once at snapshot adoption; warm checks use file
metadata, not a per-module CSS reload. Unassessed CSS keeps the existing warned
lowering path, not a fabricated ordering context.

These are worker-local preparation guarantees, not a proof of filesystem-watcher
event delivery. Captured project sessions now enable the shared assessed scalar
winners, as Vite and Metro do. Under one stylesheet epoch, complete module
contexts preserve relative priority without sharing numeric ranks across workers.
Full runtime-candidate reconciliation remains a separate concern; see
[default-output evidence and limits](../../docs/measurements/tailwind-default-order.md).

## Tailwind's own pipeline is not needed

Hozo compiles the utilities. The Tailwind entry stylesheet is read for its
`@theme` tokens and never bundled, so a Hozo project has no
`@tailwindcss/postcss` in it and nothing to import into the app.

## The same options everywhere

`@hozo/vite`, `@hozo/next`, `@hozo/metro` and `@hozo/storybook` all take
exactly `HozoProjectOptions` and add nothing:

| option | meaning |
| --- | --- |
| `css` | Tailwind entry stylesheet, read for `@theme` and not bundled |
| `content` | source globs and ignores for the project-wide scan |
| `root` | project root; defaults to whatever the bundler already knows |
| `unloweredReactNativeJsx` | policy when Web output still contains JSX backed directly by React Native after lowering: `'allow'` (default), `'warn'`, or `'error'` |
| `debug` | report scan work and timing through the bundler's logger |

An error-severity diagnostic fails the build in all four, and prints the
same way.

`unloweredReactNativeJsx` defaults to `'allow'`, which lets React Native Web remain as an
incremental-migration fallback. Set it to `'warn'` to identify remaining RN JSX tags, or
`'error'` once RNW is absent; both Turbopack and webpack then stop on any unsupported direct
React Native JSX binding rather than failing later during module resolution.

Only `'warn'` and `'error'` rewrite React Native imports to `@hozo/rn-compat` (its
`TouchableOpacity`, `Modal`, `StyleSheet` and the rest); `'allow'` leaves them as written.
Rewritten imports land in your source, so add `@hozo/rn-compat` to the application's
dependencies -- Hozo warns with `RN_COMPAT_NOT_INSTALLED` when it cannot resolve it.

## Dev mode

`next dev` runs the same loader the build does, verified against a running
server: the page lowers, the candidate stylesheet is written, and editing a
`className` updates the CSS without a restart.

The candidate stylesheet has an ordering to it that is worth knowing.
`withHozo` writes it synchronously while `next.config.ts` is evaluated — it
has to exist before the first module imports it — and a theme cannot be
read synchronously, so that first write has none. The loader rewrites it
once the theme resolves, before compiling anything.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
