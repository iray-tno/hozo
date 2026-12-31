---
'@hozo/compiler': patch
---

`@container` and `@md:p-4` in a class string resolved at run time, such as `cn('@md:p-4')`, get their CSS on Web. The project scan dropped the `@`, so it generated `md:p-4` and `container` instead. On React Native, where neither can be resolved at run time, `@container` now says so as `@md:p-4` does.
