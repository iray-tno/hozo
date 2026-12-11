---
'@hozo/primitives': patch
'@hozo/core': patch
---

Add `ErrorBoundary`, exported from `@hozo/core` and from the leaf `@hozo/core/error-boundary`. It catches a render error below it and shows your `fallback`; if that throws too, or if you pass none, it shows a bare fallback built from the host alone (DOM on Web, React Native's own components on Native). That fallback survives a failure in Hozo itself. `resetKeys`, `onReset`, `onError`, `labels` and `details` are supported (decision 017).
