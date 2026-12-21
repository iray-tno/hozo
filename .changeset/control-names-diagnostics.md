---
'@hozo/compiler': minor
'@hozo/vite': patch
'@hozo/metro': patch
---

A text field drawn by a dependency's render prop is now checked against what the dependency's manifest says names it. Vite and Metro read `controlNames` from installed packages' manifests. Inside `<Field label="Name">{(control) => …}</Field>` from `@hozo/form` or `@hozo/ui`:

- `<TextInput {...control} />`, or `nativeID={control.id}` on the Web, is named, and is not reported.
- `nativeID={control.id}` alone on Native is reported with advice to spread `{...control}`: Native names the field through `accessibilityLabelledBy`, not `id`.
- A children function that ignores its argument is reported with advice to take it and spread it, in place of the generic "add `accessibilityLabel`".

A component no manifest speaks for is diagnosed as before.
