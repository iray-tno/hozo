---
"@hozo/ui": patch
---

Restore `DataGrid` cell editor input focus after commit when the edited row moves to a new index during a live reorder on React Native Android (#3262), without stealing focus when the user moved elsewhere.
