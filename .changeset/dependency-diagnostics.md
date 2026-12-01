---
'@hozo/compiler': patch
'@hozo/vite': patch
'@hozo/metro': patch
---

Hozo's build warnings now name the file they are about (`[hozo] src/App.tsx: CODE: message`), and files inside `node_modules` no longer warn. A package that ships source, such as `@hozo/ui`, is compiled with your app, and its warnings were about code you cannot edit: an app that used four `@hozo/ui` components printed 58 of them, with no file name to show they were not yours. An error in an installed package still stops the build. A workspace package linked into the project resolves to its own path and still warns there.
