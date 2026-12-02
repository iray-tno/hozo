---
'@hozo/form': minor
---

`Field` takes `controlId`: an id the caller already has for the control. On the Web it is the `id` handed to the control and the label's `for`, so a wrapper that takes an `id` from its own caller keeps the label association; on React Native it is handed to the control as `nativeID`. Left out, the id is generated as before, and the error's and description's ids are generated either way.
