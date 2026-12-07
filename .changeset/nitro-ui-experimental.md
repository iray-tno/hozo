---
'@hozo/nitro-ui': minor
'@hozo/compiler': minor
---

New, experimental: `@hozo/nitro-ui`, a Rolldown plugin that compiles Hozo components for NitroUI (`nitro-ui-renderer` 0.4.0). It emits no accessibility props, because 0.4.0 has none, and warns on every element that loses some; `accessibility: 'proposed'` emits the API proposed upstream instead. `compileNitroUi` takes the same option, and its default is now `'off'`.
