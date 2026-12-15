---
'@hozo/metro': patch
---

The experimental owner preflight accepts the names Metro 0.88 gives its own
runtime modules (`metro:runtime/...`). It refused them as unknown packages, so
every build that used it stopped on React Native 0.89.
