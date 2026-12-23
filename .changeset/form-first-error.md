---
'@hozo/form': patch
'@hozo/ui': patch
---

`Form` moves focus to the first error on the submission that reveals it. Most forms show no error until the first press, and that press called `onSubmit`, showed the errors and left focus on the button; only the second one moved it. If `onSubmit` moves focus itself, that is kept, and an error that arrives later, from a server, moves nothing. On the Web only: React Native has no way to move a screen reader to a field.
