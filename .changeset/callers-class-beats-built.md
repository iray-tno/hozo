---
'@hozo/compiler': patch
'@hozo/ui': patch
---

On the Web, a class you pass to an `@hozo/ui` component beats the component's own look in more of them, as it already did in `Button` or `Card`. `<Alert className="bg-zinc-500">` changed the background and `bg-amber-500` did nothing, because the two lists met as one string and Tailwind's order chose between them, by name. This covers `Accordion`, `Alert`, `Calendar`, `Checkbox`, `CodeBlock`, `Field`, `FileDropzone`, `ResizablePane`, `Splitter`, `Switch`, `Toolbar`, `Tooltip` and `Tree`.

A class that had no effect until now can start to apply. A state such as `hover:` or `disabled:` still wins: the text of a disabled `Switch` keeps its disabled colour whatever you pass. A look the component picks in code is not such a state: `<FileDropzone className="bg-white">` stays white while files are dragged over it, and only its border shows that.

The same holds for a wrapper of your own around one of those components of `@hozo/patterns` or `@hozo/form`, when it joins the lists with `cx(own, className)`, a template or ``className ? `${own} ${className}` : own``, and `own` is a string or a `const` of the same file. React Native is as before.
