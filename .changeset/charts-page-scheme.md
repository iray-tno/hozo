---
'@hozo/charts': patch
---

On Web, a `{ light, dark }` palette now follows the page's own `color-scheme` when the root declares one (`light` or `dark`, as a site with a theme switch sets it), and the system colour scheme only when the page offers both or says nothing. A chart on a page switched to light no longer draws its dark palette because the operating system prefers dark.
