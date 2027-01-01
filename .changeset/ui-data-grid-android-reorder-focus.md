---
"@hozo/ui": patch
---

Restore `DataGrid` cell editor input focus when the edited row moves to a new index during a live reorder on React Native Android (and on Web DOM moves) (#3262), without stealing focus when the user moved elsewhere.
