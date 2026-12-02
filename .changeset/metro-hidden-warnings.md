---
'@hozo/metro': patch
---

A Metro bundle that leaves out warnings about installed packages now ends with the same line as a Vite build: `[hozo] N warnings in installed packages not shown; set HOZO_SHOW_DEPENDENCY_WARNINGS=1 to show them`. The count is still right on a warm cache, when Metro reuses its compiled output and Hozo compiles nothing. The dev server prints the line again only when the count changes. With `HOZO_SHOW_DEPENDENCY_WARNINGS=1`, Metro now also shows the class warnings in an installed package's own files, which it used to drop without counting.
