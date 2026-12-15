---
'@hozo/patterns': minor
'@hozo/compiler': minor
---

`Dialog` takes `scrimClassName`: a scrim drawn as an element inside the dialog
instead of `::backdrop`. It carries the dialog's `data-state`, and the dialog
waits for its exit, so the scrim can fade out with the panel.
`closeOnBackdropPress` takes a press on it, which also makes that prop work for
a dialog that fills the window. On React Native it is a layer behind the panel.

`@hozo/ui`'s `Dialog` does not take it: that one is the panel itself, with its
own scrim.

`open:` on a `Dialog` no longer warns that it can never apply.
