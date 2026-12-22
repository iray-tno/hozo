---
'@hozo/patterns': patch
'@hozo/ui': patch
---

Add `CheckboxGroup`: several checkboxes under one question, with an optional box that chooses all of them and is mixed while some are chosen. A disabled option keeps its value and does not count towards "all". `Checkbox` takes `accessibilityHint` and `invalid`. On Android, a mixed `Checkbox` now keeps its name: TalkBack said only "mixed".
