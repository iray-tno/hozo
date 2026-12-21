---
"@hozo/ui": patch
"@hozo/a2ui": patch
---

Add an optional `wrap` prop to `@hozo/ui` `Stack` (compiled to `flex-wrap` on Web and Native), default `@hozo/a2ui` horizontal `Stack` rows to `wrap: true` so agent-generated headers and button rows do not overflow narrow cards, and stack the landing A2UI playground panes vertically so the live surface fits cleanly inside the docs column.
