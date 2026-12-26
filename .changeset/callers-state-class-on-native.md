---
'@hozo/compiler': patch
'@hozo/core': patch
'@hozo/engine': patch
'@hozo/ui': patch
---

On React Native, a class you pass to a component for a state wins over the component's own look for that state, as it does on the Web. `<Button className="disabled:bg-emerald-200" disabled>` is that green now. This goes for `Button`, `Chip`, `Input`, `Pagination`, and for your own components that put a `className` beside their classes with `cx`.

A class with no state in it still loses to the component's look for a state, so a disabled button keeps looking disabled.

The output of this `@hozo/compiler` needs this version of `@hozo/core` or later.
