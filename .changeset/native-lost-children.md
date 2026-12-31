---
'@hozo/compiler': patch
'@hozo/primitives': patch
---

React Native: children are no longer lost, or counted as one, in two more ways of writing a component. With several spreads (`<View {...extra} {...props} className="space-y-2" />`) or a member (`{...props.viewProps}`), `space-*`, `divide-*`, `grid`, `before:` and `after:` keep the children. And `grid`, `space-*` and `divide-*` count what is inside a fragment, as on the Web: `<>{items}</>` took one grid cell and no spacing.
