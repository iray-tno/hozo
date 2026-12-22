---
'@hozo/compiler': patch
---

`hozo manifest --sources` refuses a `hozo.controlNames` entry in `package.json` whose name the package's entry does not export, instead of writing an entry no import would ever look up. The check follows `export * from` into the package's own files, and is skipped when the entry re-exports everything from another package.
