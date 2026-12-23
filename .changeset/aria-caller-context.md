---
'@hozo/compiler': patch
'@hozo/migration-audit': patch
---

Hozo recognizes a required ARIA ancestor supplied by direct JSX callers, including a tab rendered inside a tablist. Project audits also follow direct imports in the selected files. Missing or conflicting caller evidence keeps the warning.
