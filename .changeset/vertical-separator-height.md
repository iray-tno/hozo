---
'@hozo/ui': patch
'@hozo/a2ui': patch
---

Draw a vertical `Separator` as tall as its row. It had no height on the Web under Tailwind's preflight, and one pixel on React Native. The `Separator` in Hozo's A2UI catalog had the same fault on the Web.
