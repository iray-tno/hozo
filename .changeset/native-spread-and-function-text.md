---
'@hozo/compiler': patch
'@hozo/primitives': patch
'@hozo/core': patch
---

React Native: text is drawn in three more places it was lost: with several spreads on one element, `<View {...view} {...rest} />`; from a prop that is spread, `<View {...props.view} />`; and when a `Pressable`'s function child returns it, `<Pressable>{({ pressed }) => (pressed ? 'Down' : label)}</Pressable>`.
