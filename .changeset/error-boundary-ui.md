---
'@hozo/ui': patch
'@hozo/primitives': patch
'@hozo/behaviors': patch
'@hozo/core': patch
---

Add `ErrorBoundary` and `ErrorFallback` to `@hozo/ui`. A boundary given no `fallback` now shows a fallback drawn with your theme, with "Try again", announced to screen readers; `ErrorFallback` takes another `title`, `message`, `retryLabel` or extra `actions`, and its strings translate as `hozo.errorBoundary.*`. In every package, `onError` is now also called for errors caught by boundaries inside it, so one reporter at the root sees them all, and a reporter that throws no longer breaks the fallback. The bare fallback fits the space of what it replaces instead of centring itself, uses an `<h2>`, and takes focus only when focus was lost with the content. `describeError` is exported.
