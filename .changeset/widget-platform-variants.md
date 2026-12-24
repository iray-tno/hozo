---
"@hozo/compiler": patch
---

Resolve `ios:`, `android:`, `native:`, `web:`, and `not-*` platform variants statically at compile time in standalone SwiftUI and Jetpack Glance widget codegen (`compileWidget` / `hozo widget`), with variant-over-unqualified precedence and zero diagnostics for pruned other-platform utilities (such as `ios:shadow-md` or `web:cursor-pointer` when compiling for Jetpack Glance).
