---
'@hozo/ui': patch
---

`Markdown` now draws a hard break, made with two spaces or a `\` at the end of a line, as a line break on the Web too. Before, the break showed only on React Native, and the Web turned it into a space. It also draws links when you pass `onLinkPress`. The link sits inside its sentence on both platforms, and pressing it calls `onLinkPress` with the address. Only `http:`, `https:` and `mailto:` addresses become links. Without `onLinkPress`, links show only their text, as before.
