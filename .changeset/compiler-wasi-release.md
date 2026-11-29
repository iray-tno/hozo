---
'@hozo/compiler': patch
---

`@hozo/compiler` now also ships `@hozo/compiler-wasm32-wasi`, the compiler built for WebAssembly, for hosts that cannot load a native addon, such as a StackBlitz WebContainer. It is listed as an optional dependency, and npm and pnpm install it only when asked for `wasm32`, so an ordinary install downloads nothing new. The compiler loads it only when no native package fits. It is built on emnapi v2, which is still a pre-release.
