---
'@hozo/cli': patch
---

`hozo init` imports `@hozo/ui`'s theme when the package is already in `package.json`, not only with `--ui`. It used to write a stylesheet without it and then end on an error about that stylesheet.
