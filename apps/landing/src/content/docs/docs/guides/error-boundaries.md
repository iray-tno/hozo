---
title: "Error boundaries"
description: "Catch a render error, show a fallback that fits the app, and report it in one place."
sidebar:
  order: 7
---

`ErrorBoundary` catches an error thrown while rendering below it, and shows
a fallback instead of a blank window. It works the same on Web and React
Native.

```tsx
import { ErrorBoundary } from '@hozo/ui'

export function Root() {
  return (
    <ErrorBoundary onError={report}>
      <App />
    </ErrorBoundary>
  )
}
```

With `@hozo/ui`, a boundary given no `fallback` shows `ErrorFallback`. It is
drawn with your theme's tokens and says "Something went wrong", with a "Try
again" button. Screen readers announce it when it appears.

Without `@hozo/ui`, import `ErrorBoundary` from `@hozo/core`. Its default
fallback is a plain one with no theme, so pass `fallback` to show your own.

## Wrap the parts that can fail on their own

A boundary at the root keeps the window from going blank. Smaller
boundaries keep one failing part from taking the page with it, and both
fallbacks fit the space of what they replace:

```tsx
<ErrorBoundary>
  <RevenueChart />
</ErrorBoundary>
```

## Your own fallback

Most apps want to say what to do next, and only the app knows that. Start
from `ErrorFallback` and change what you need:

```tsx
import { Button, ErrorBoundary, ErrorFallback } from '@hozo/ui'

<ErrorBoundary
  fallback={(props) => (
    <ErrorFallback
      {...props}
      title="This page could not be shown"
      actions={<Button href="/">Go home</Button>}
    />
  )}
>
  <Page />
</ErrorBoundary>
```

`title`, `message` and `retryLabel` replace its text, and `actions` go after
"Try again". `details` shows what was thrown, which is useful in an internal
tool. Its default strings are Hozo messages (`hozo.errorBoundary.title`,
`.message` and `.retry`), so they translate through
[Hozo's i18n connection](../../reference/behaviors/).

A fallback can also be anything you render: `fallback` takes an element, or
a function of `{ error, reset }`.

## Reporting

`onError` is called for every error caught by its boundary **or by any
boundary inside it**. One reporter at the root is enough, however many
boundaries the app has:

```tsx
// Sentry
import * as Sentry from '@sentry/react'

<ErrorBoundary
  onError={(error, info) =>
    Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack } } })
  }
>
```

```tsx
// Firebase Crashlytics, React Native
import { getCrashlytics, log, recordError } from '@react-native-firebase/crashlytics'

<ErrorBoundary
  onError={(error, info) => {
    const crashlytics = getCrashlytics()
    log(crashlytics, info.componentStack ?? '')
    recordError(crashlytics, error instanceof Error ? error : new Error(String(error)))
  }}
>
```

A caught error does not reach the global handlers (`window.onerror`,
`ErrorUtils`), so `onError` is how those errors get reported. A reporter
that throws is logged, and the fallback is still shown.

## Recovering

- **`reset`**, passed to a fallback, renders the children again. It is what
  "Try again" calls.
- **`resetKeys`** resets a boundary that has caught when any key changes,
  for example the route, so moving away from a broken page recovers:

  ```tsx
  <ErrorBoundary resetKeys={[pathname]}>
  ```

- **`onReset`** is called either way, with `reason: 'reset' | 'keys'`.

## If the fallback fails too

If a fallback throws, for example because the failure is in the theme it is
drawn with, the boundary shows a bare fallback in its place, and reports
that error too. The bare fallback is built from the platform alone, with no
Hozo code, so the window is never left blank. You should rarely see it.

Its text is English, because it cannot use Hozo's i18n. Pass `labels` to
translate it. Pass `details` to show the stack in it; it is shown in
development only by default.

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

Why it is built this way is [decision 017](https://github.com/iray-tno/hozo/blob/main/docs/decisions/017-error-boundary.md).
