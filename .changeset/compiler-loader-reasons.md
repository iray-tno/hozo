---
'@hozo/compiler': patch
---

When no compiler binding loads, the error now says why each candidate failed: "not installed", or the first line of its load error. When the platform package is installed but cannot load, as in StackBlitz, it now says to install `@hozo/compiler-wasm32-wasi`, not to reinstall `@hozo/compiler`.
