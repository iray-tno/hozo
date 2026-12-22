---
'@hozo/compiler': minor
---

A pressable's `text-*` reaches a nested `Text` on Native when the component is written as a member: `<UI.Button>` after `import * as UI from './components/ui'`, or from a module that says `export * as UI from './ui'`. Such text drew without the color and size the component hands it. A package's manifest lists the components of a module it exports whole by path, `"UI.Button"`, under `textForwarding` and `controlNames`; compilers older than this release refuse a `--sources` manifest with such keys.
