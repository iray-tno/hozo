---
"@hozo/metro": patch
---

Preserve a leaf module's exported aliases when optimizing Native imports. Source-distributed UI components such as `Badge` no longer resolve to an unexported local binding.
