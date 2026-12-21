---
'@hozo/compiler': minor
'@hozo/form': minor
'@hozo/ui': minor
---

Package manifests gain a `controlNames` channel, which records the props of a render prop's argument that name the control it draws, per platform. `@hozo/form`'s `Field` and `@hozo/ui`'s `Field` publish `{ web: ['id'], native: ['accessibilityLabel', 'accessibilityLabelledBy'] }`. The compiler derives it from source: either a `<label htmlFor>` or a `nativeID`-labelled `Text` wired to the `children(...)` argument, or the children handed on to a component that has one.

Breaking: a `@hozo/compiler` older than this release rejects the new `@hozo/form` and `@hozo/ui` manifests as invalid. Upgrade `@hozo/*` together.
