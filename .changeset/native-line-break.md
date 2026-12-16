---
"@hozo/compiler": patch
"@hozo/core": patch
---

On Android, `[line-break:strict]` (or `loose`, `normal`) and `[word-break:auto-phrase]` on a `Text` now decide where Japanese lines break, with React Native 0.89 and Android 13 or later. They used to be ignored with a warning; the warning now says where they apply. iOS has no such control. A later `break-normal` or `text-wrap` also undoes an earlier `break-keep` or `text-balance`, as on the Web.
