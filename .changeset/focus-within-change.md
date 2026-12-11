---
'@hozo/primitives': minor
'@hozo/semantics': minor
'@hozo/engine': minor
'@hozo/compiler': minor
---

`View` and the semantic containers (`Fieldset`, `Section`, `ListItem` and the rest) take `onFocusWithinChange`, called with `true` when focus moves inside and `false` when it leaves. Moving between two fields inside does not call it, so a form section can, for example, hold its validation until the user leaves it. On the Web it is the element's bubbling `focus` and `blur`, composed with any `onFocus`/`onBlur` the element also has; on React Native, where focus events do not bubble, the compiler wraps the children in the store `focus-within:` already counts with.
