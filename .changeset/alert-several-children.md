---
'@hozo/patterns': patch
'@hozo/ui': patch
---

React Native: an `Alert` whose message is several children, such as `<Alert>{error}{stale ? ' Showing previous results.' : ''}</Alert>`, shows its text. It drew an empty box, and iOS announced nothing. Text beside an element is drawn too.
