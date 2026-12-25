---
'@hozo/compiler': patch
---

A crash inside the compiler is now an error with the file's name, instead of the end of the build or dev server. This does not cover the WebAssembly build that StackBlitz uses, nor code nested deep enough to fill the stack.
