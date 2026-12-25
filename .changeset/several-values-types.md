---
'@hozo/patterns': patch
'@hozo/ui': patch
---

`Combobox` and `Listbox` with `multiple` type-check under TypeScript 5 and 6 as they do under 7. `<Listbox multiple options={people} value={names} onValueChange={setNames} />` was an error there, and the type had to be named: `<Listbox<string> …>`. `@hozo/patterns` exports `ListboxSingleProps` and `ListboxMultipleProps`, as it already does for `Combobox`.
