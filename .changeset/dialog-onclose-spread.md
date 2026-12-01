---
'@hozo/compiler': patch
---

A `Dialog` whose props arrive in a spread (`<Dialog {...rest} />`) is no longer reported as having no `onClose`. The spread may carry it, and the warning named a modal as a trap in code that passes its caller's `onClose` on, which includes `@hozo/ui`'s own `Dialog`. A spread that provably leaves `onClose` out, as in `function D({ onClose, ...rest })`, still gets the warning.
