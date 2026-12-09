---
'@hozo/compiler': patch
---

An `accessibilityValue` that may be `undefined`, such as `known ? { min, max, now } : undefined`, no longer throws during render on the Web. The compiled `aria-value*` attributes read it with `?.`, so `undefined` sets none of them, as the uncompiled `View` already did.
