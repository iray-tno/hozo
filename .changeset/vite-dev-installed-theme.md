---
'@hozo/vite': patch
---

Editing the theme while the Vite dev server runs now restyles `@hozo/ui` and other packages that ship their source. The server kept serving the stylesheets it had compiled for them against the previous theme, so adding `@import "@hozo/ui/theme.css"` to a running project did nothing until a restart.
