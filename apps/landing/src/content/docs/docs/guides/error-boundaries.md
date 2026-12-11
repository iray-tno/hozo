---
title: "Error boundaries"
description: "Catch a render error and show something other than a blank window, even when Hozo itself is what failed."
sidebar:
  order: 7
---

`ErrorBoundary` catches an error thrown while rendering below it, and shows
a fallback instead of a blank window. It works the same on Web and React
Native.

```tsx
import { ErrorBoundary } from '@hozo/core/error-boundary'

export function Root() {
  return (
    <ErrorBoundary onError={(error, info) => report(error, info.componentStack)}>
      <App />
    </ErrorBoundary>
  )
}
```

Import it from `@hozo/core/error-boundary` at your app's root, not from
`@hozo/core`. That subpath loads nothing else from Hozo, so the boundary
still exists if Hozo's own entry fails while it is being loaded. The rest of
the app can import it from `@hozo/core` as usual.

## Your fallback, and the one under it

Pass `fallback` to show your own screen. It can be built with Hozo like the
rest of your app:

```tsx
<ErrorBoundary
  fallback={({ error, reset }) => (
    <View className="gap-4 p-6">
      <Text role="heading">This page could not be shown</Text>
      <Button onPress={reset}>Try again</Button>
    </View>
  )}
>
  <Page />
</ErrorBoundary>
```

If your fallback throws too (for example because the failure is in the
theme or the style engine it also uses), the boundary shows its own bare
fallback in its place.

- **On Web,** that fallback is plain DOM with inline styles in the system's
  colours. Its heading takes focus when it appears, and it offers "Try again"
  and "Reload" as real buttons.
- **On React Native,** it is built from React Native's own `View`, `Text`
  and `Pressable`, and announces itself to a screen reader. It offers "Try
  again" only, because a production app cannot reload itself.

Either way, it imports nothing from Hozo, so a failure in Hozo cannot take
it down too. Without `fallback`, the bare one is what you get.

## Recovering

- **`reset`**, passed to your fallback, renders the children again.
- **`resetKeys`** resets a boundary that has caught when any key changes,
  for example the route, so moving away from a broken page recovers:

  ```tsx
  <ErrorBoundary resetKeys={[pathname]}>
  ```

- **`onReset`** is called either way, with `reason: 'reset' | 'keys'`.

## The bare fallback's text

Its strings are English, and they do not go through
[Hozo's i18n connection](../../reference/behaviors/): that connection is Hozo
code, and this fallback exists for when Hozo is what failed. Pass `labels`
once, at the root, to translate them:

```tsx
<ErrorBoundary
  labels={{ title: 'Une erreur est survenue', retry: 'Réessayer', reload: 'Recharger' }}
>
```

The error's message and stack are shown only in development. Pass
`details={false}` to hide them there too, or `details` to show them always.

## What a boundary cannot catch

A boundary catches errors thrown while React renders, in lifecycle methods,
and in constructors below it. It does not catch:

- **Errors while modules load,** before React renders anything. On Web, put
  a short message in your `index.html` that the app removes once it has
  mounted. On React Native, the platform's crash screen applies, and
  `ErrorUtils.setGlobalHandler` can report the error.
- **Errors in event handlers and async code.** Handle them where they are
  thrown. To report the rest, use `window.addEventListener('error')` and
  `'unhandledrejection'` on Web, and the global handler on React Native.
- **Errors during server rendering.**

For reporting across the whole app, React 19's `createRoot(container, {
onCaughtError, onUncaughtError })` sees every error. `onError` sees only the
errors one boundary caught.

Why it is built this way is [decision 017](https://github.com/iray-tno/hozo/blob/main/docs/decisions/017-error-boundary.md).
