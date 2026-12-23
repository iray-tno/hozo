---
'@hozo/compiler': minor
'@hozo/vite': patch
'@hozo/metro': patch
'@hozo/next': patch
---

Link each diagnostic to its explanation. The first time a build raises a code, and in every error, it prints the address of that code in the new [diagnostics reference](https://iray-tno.github.io/hozo/docs/reference/diagnostics/). `hozo explain` no longer mentions documents only Hozo's repository has, and describes `PROP_HAS_NO_NATIVE_EQUIVALENT` correctly.
