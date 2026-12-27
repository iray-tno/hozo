---
'@hozo/engine': patch
'@hozo/compiler': patch
'@hozo/metro': patch
---

On React Native too, a class you pass to one of those components of `@hozo/ui` beats the component's own look, whatever it is called. `<Alert className="bg-zinc-500">` changed the background and `bg-amber-500` did nothing, because the component resolves its own list and yours as one string, in Tailwind's order. The compiler now writes between the two where yours begins.

A class that had no effect until now can start to apply. The component's `hover:`, `disabled:` and other states still win over it, and a class of yours for the same state wins over those, as on the Web.

This also holds for a wrapper of your own around a component of `@hozo/patterns` or `@hozo/form`, when it joins the lists with `cx(own, className)`, a template or ``className ? `${own} ${className}` : own``, with your caller's list last.
