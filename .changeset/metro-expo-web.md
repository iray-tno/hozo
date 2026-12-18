---
'@hozo/metro': minor
---

Support Expo's Web output. In an Expo project, `expo export --platform web` and the dev server now compile your files to DOM elements and CSS, as Vite and Next do. They used to compile to React Native for the Web too, and a page that used a Hozo component was blank. The setup is the same `metro.config.js`.
