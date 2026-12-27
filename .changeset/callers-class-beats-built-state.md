---
'@hozo/compiler': patch
'@hozo/form': minor
'@hozo/ui': patch
---

A class you pass to `InputGroup`, `PasswordInput` or `SearchInput` beats the group's own look, whatever the class is called, on the Web and on React Native. So does a border or outline colour in `thumbClassName` of `ColorPicker` on the Web. The looks for an error, for focus and for a disabled field still win over it.

`InputGroup` of `@hozo/form` takes a class string besides a function of its state. The states are `disabled:`, `data-[hozo-invalid]:` and `data-[hozo-focused]:` in it, on both platforms:

```tsx
<InputGroup className="border border-gray-400 data-[hozo-invalid]:border-red-600 data-[hozo-focused]:outline-2">
```

**Breaking:** a `@hozo/compiler` older than this release rejects the new `@hozo/form` manifest as invalid. Upgrade `@hozo/*` together.
