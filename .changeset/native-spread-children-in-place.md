---
'@hozo/compiler': patch
'@hozo/primitives': patch
'@hozo/core': patch
---

React Native: children that any spread brings are drawn, whatever the spread is: what a hook returns (`const view = useView()`, `<View {...view} />`) and what a call returns (`<View {...make()} />`), with a divider, a grid or a `before:` around them too.
