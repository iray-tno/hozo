---
'@hozo/compiler': patch
'@hozo/vite': patch
---

A Vite build that leaves out warnings about installed packages now says so in one line at the end: `[hozo] 58 warnings in installed packages not shown; set HOZO_SHOW_DEPENDENCY_WARNINGS=1 to show them`. A build that leaves none out prints nothing. Setting `HOZO_SHOW_DEPENDENCY_WARNINGS=1` shows those warnings again in Vite and Next.js, which helps when you work on a library from inside an app.
