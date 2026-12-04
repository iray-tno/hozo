---
'@hozo/compiler': patch
---

A React Native component that shows two different custom animations from separate `return`s now builds. Both were given the same variable name, so the compiled file did not parse.
