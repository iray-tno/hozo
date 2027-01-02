# 017: Hozo ships an ErrorBoundary whose last fallback cannot be broken by Hozo

**Question:** should Hozo ship an `ErrorBoundary` for Web and Native? If it
does, what may its default fallback be built from? ([#2685](https://github.com/iray-tno/hozo/issues/2685))

## Decision

1. **Yes.** It is one shared class component with a `react-error-boundary`
   shaped API: `fallback`, `onError`, `resetKeys` and `onReset`.
2. **The last fallback is built from the host only.**
   - On Web it is DOM elements with inline styles.
   - On Native it is `View`, `Text` and `Pressable` from `react-native`, not
     from Hozo.
   - It imports nothing from Hozo: not the style engine, not the theme, not a
     primitive, and not `@hozo/behaviors` for its strings. A test enforces
     this, the way `scripts/native-hosts.test.mjs` enforces decision 010.
3. **Two stages.** The caller's `fallback` renders first, and it may use
   Hozo. If that throws too, the bare host fallback renders in its place. A
   styled fallback is what an app wants, and a fallback that can fail for the
   same reason as the app is why the bare one exists.
4. **It is a leaf module**, importable on its own (for example
   `@hozo/core/error-boundary`), and also exported from the index
   for convenience. The docs tell an app to import the leaf at its root. If
   Hozo's index throws while it is being evaluated, a boundary imported from
   that index never exists. The leaf still does, because it does not
   evaluate the index.
5. **The docs say what no boundary can catch**, and what to use instead (see
   below).

## Amended: the themed default, reporting, and where it sits

Points 2 and 3 stand: the last fallback is host-only, and the caller's
fallback comes first. What changed is what a caller who passes nothing
gets, and how much the docs say about Hozo failing.

- **Hozo-proofing is the implementation's job, not the user's.** Once Hozo
  is stable, a user wants a fallback that looks like their app, and the
  guarantee above is something they should not have to think about.
- **`@hozo/ui` ships `ErrorBoundary` and `ErrorFallback`.** Its boundary
  is core's, with the themed `ErrorFallback` as the default first stage.
  The theme's tokens live in `@hozo/ui`, and `@hozo/ui` depends on core,
  so a themed default cannot live in core. Core's default stays the bare
  fallback; with `@hozo/ui` the bare one is only the second stage.
  `ErrorFallback` is exported so that a caller can change its title,
  message or actions without writing a fallback from nothing. Its strings
  go through decision 008's connection (`hozo.errorBoundary.*`).
- **Point 4 no longer leads the docs.** The leaf still exists and still
  imports nothing else from Hozo. But it only helps when the code below the
  boundary is loaded lazily (`React.lazy`). An app that imports Hozo
  statically fails before React renders anything if Hozo throws while
  loading, so no boundary runs either way.
- **`onError` sees what nested boundaries catch.** Each boundary passes
  its children a report that calls its own `onError` and then its
  parent's. One reporter at the root (Sentry, Crashlytics) then sees every
  caught error, including one thrown by a fallback, without being passed to
  each boundary. A reporter that throws is logged, not rethrown.
- **The bare fallback fits what it wraps.** A boundary can wrap one card,
  so the fallback has no outer margin and no height of its own. Its heading
  is an `<h2>`, and it takes focus only when focus was inside what failed
  and went with it.

## Why ship it at all

The case for every app writing its own boundary is that React already gives
you one: `getDerivedStateFromError` and `componentDidCatch` behave the same
on React DOM and React Native. The case against is that writing one inside a
Hozo app has a trap that is Hozo's, not React's:

- **The obvious fallback is built from the thing that failed.** A fallback
  written as `<View className=...>` goes through the same style engine,
  theme and compiled output as the app it replaces. When the failure is
  there, the fallback throws again and the user gets a blank window.
- **It has happened in this repository.** The Native showcase's own
  boundary (`examples/native-showcase/src/ui-docs/Preview.tsx`, `Caught` and
  `Failure`) threw on every story on its first device run.
  - The Native compiler had hoisted `useHozoDark()`, which a themed class
    needs, into the class's `render()`. That is an invalid hook call
    ([#1183](https://github.com/iray-tno/hozo/issues/1183), fixed in #1184).
  - The boundary failed because of Hozo itself, which is exactly the failure
    a boundary exists to contain.
  - The file kept its fallback in a separate function component because of
    it, until it moved to this `ErrorBoundary`.
- **A downstream app reached the same conclusion on its own.** Envarly
  (Hozo 0.7.0, Web through Tauri) keeps its 71-line `ErrorBoundary` as plain
  DOM with inline styles on purpose, so that it survives a Hozo failure.

Every app that gets this right repeats the same reasoning. Every app that
does not finds out with a blank window. That is the test for putting
something in the library.

## The API

```ts
interface ErrorBoundaryProps {
  children: ReactNode
  /** Rendered instead of `children` after a render throws. If it throws too,
   *  the bare host fallback renders. Default: the bare host fallback. */
  fallback?: ReactNode | ((props: FallbackProps) => ReactNode)
  /** For reporting. Called once per caught error, from `componentDidCatch`. */
  onError?: (error: unknown, info: ErrorInfo) => void
  /** When any of these change (Object.is), a caught boundary resets. */
  resetKeys?: readonly unknown[]
  /** Called when the boundary resets, from `reset()` or from `resetKeys`. */
  onReset?: (details: { reason: 'reset' | 'keys' }) => void
  /** The bare fallback's strings. English by default; see "Strings". */
  labels?: Partial<ErrorBoundaryLabels>
}

interface FallbackProps {
  /** What was thrown. Not always an `Error`. */
  error: unknown
  /** Clears the caught state and renders `children` again. */
  reset: () => void
}
```

The bare host fallback:

| | Web | Native |
| --- | --- | --- |
| Container | `<div role="alert">`, inline styles | `View` with `accessibilityRole="alert"`, inline `style` |
| Heading | `<h2 tabIndex={-1}>`, which takes focus on mount if focus was lost (amended) | `Text` with `accessibilityRole="header"`; `AccessibilityInfo.announceForAccessibility` on mount |
| Message | `<p>`: the error's message | `Text` |
| Details | `<pre>` with the stack, in development only | `Text` with the stack, `__DEV__` only |
| Actions | "Try again" (`reset`) and "Reload" (`location.reload()`), both real `<button>`s | "Try again" (`reset`) only. A production app cannot reload itself, and `DevSettings.reload` is development-only. |

### Strings

The bare fallback cannot use `@hozo/behaviors`' messages: importing them is
importing Hozo. Its strings are English defaults that can be overridden
through `labels`. An app that localises passes `labels` once at its root.
This is the one place where a Hozo component does not follow
[decision 008](008-i18n-is-a-connection.md), and that is on purpose.

## What a boundary cannot catch, and what to use instead

React boundaries catch errors thrown while rendering, in lifecycle methods
and in constructors below them. They do not catch:

- **Errors at module evaluation or import**, including Hozo failing before
  React renders anything.
  - Web: put a static message in `index.html` that the app removes once it
    mounts.
  - Native: the platform's crash screen, or a global handler set through
    `ErrorUtils.setGlobalHandler`.
- **Event handlers and async code.** Report them where they are thrown, or
  with `window.addEventListener('error' | 'unhandledrejection')` on Web and
  the global handler on Native.
- **Errors in the boundary's own fallback**, beyond the second stage. The
  bare fallback is the last stage, and keeping it free of Hozo is what makes
  that safe.
- **Errors during server rendering.**

React 19's `createRoot(container, { onCaughtError, onUncaughtError })` is the
root-level place for reporting. `onError` is for one boundary. The docs
should show both.

## Rejected

- **A separate package with no dependency on the rest of Hozo.** It gives
  the same guarantee as a leaf module, and adds a package to publish,
  version and document. The guarantee comes from the module's imports, not
  from its package boundary, and a test checks those imports. Reopen this if
  bundlers are shown to evaluate the index when only the leaf is imported.
- **A fallback built from Hozo primitives.** See "Why ship it at all".
- **Only documenting the pattern.** Every app would have to get the same
  three details right: host-only elements, the second stage, and importing
  the leaf. The one example in this repository needed a fix to get there.
- **Re-exporting `react-error-boundary`.** Its default renders nothing, and
  it has no host fallback. The API shape is borrowed because it is familiar,
  not the package.

## What would reopen this

- React adds a function-component boundary, or changes what a boundary
  catches.
- Hozo's build plugins start rewriting host elements (`div`, or
  `react-native`'s `View`) in modules that import no Hozo primitive, which
  would make "host-only" impossible to guarantee from
  imports alone.
- An app needs the bare fallback styled to its theme often enough that
  `labels` and the two stages do not cover it.
