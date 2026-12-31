---
'@hozo/patterns': patch
'@hozo/ui': patch
---

React Native: an `AlertDialog` or a `ContextMenu` whose content is several children, such as `<AlertDialog …>{error}{hint}</AlertDialog>`, shows its text. Text there was not drawn unless it was the only child.
