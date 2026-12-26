---
"@hozo/behaviors": minor
"@hozo/core": minor
"@hozo/charts": patch
---

Export `useReducedMotion()` publicly from `@hozo/behaviors` (`.` and `./native`) and `@hozo/core`, returning `true` during SSR and until the platform preference resolves on Web (`matchMedia`) and React Native (`AccessibilityInfo`). Migrate `@hozo/charts`, the landing 3D studies, and the Native showcase to share this hook.
