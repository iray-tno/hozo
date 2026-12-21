---
'@hozo/compiler': minor
'@hozo/next': patch
---

`hozo manifest --sources` now writes `controlNames` for any package, so a labelled wrapper outside `@hozo/form` gets the same accessible-name diagnosis in the apps that use it. It is read from the source, with `.native` files read for Native, or declared under `hozo.controlNames` in `package.json` where the source does not show it. A declaration without `--sources` is an error, since a version 1 manifest cannot hold it. Next.js builds read `controlNames` from dependencies too, as Vite and Metro do.
