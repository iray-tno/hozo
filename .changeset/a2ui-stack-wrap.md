---
"@hozo/a2ui": patch
---

Add an optional boolean `wrap` prop to `@hozo/a2ui`'s `Stack` schema (defaulting horizontal `direction: "row"` stacks to `wrap: true` via `flex-wrap`) so agent-generated headers and button rows do not overflow narrow cards, and stack the landing A2UI playground panes vertically so the live surface fits cleanly inside the docs column.
