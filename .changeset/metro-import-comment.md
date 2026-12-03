---
"@hozo/metro": patch
---

Use parsed import declarations for Metro's Hozo barrel rewrite, so import examples in comments and strings stay untouched. Native apps that draw a table no longer fail when a semantic dependency contains such an example.
