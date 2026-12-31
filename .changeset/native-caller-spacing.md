---
'@hozo/compiler': patch
---

React Native: `space-*` and `divide-*` in a class known only at run time, such as a caller's `<Card className="space-y-4">`, no longer become the element's own margin and border. They cannot reach the children from there, so they now do nothing and warn when used, with `gap-*` as the way to pass a gap. `animate-*`, which did nothing without a word, warns too.
