---
'@hozo/compiler': patch
---

A compiled `TextInput`'s `onKeyPress` now runs on `keydown`, as the uncompiled one does, so it hears Escape, Tab, the arrows and every other key. Before, it was passed to the DOM as `onKeyPress` and ran on `keypress`, which never fires for those. `onSubmitEditing`, `blurOnSubmit` and `returnKeyType` written on a compiled `TextInput` now work too: they reached the DOM as attributes nothing read.
