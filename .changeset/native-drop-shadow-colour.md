---
'@hozo/compiler': patch
---

A drop shadow with a colour, such as `drop-shadow-md drop-shadow-red-500`, no longer breaks the build on React Native. The colour was written with its own quotes inside the string of the filter, so the compiled module did not parse.
