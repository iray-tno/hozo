---
'@hozo/vite': patch
---

A production Web build no longer ships the CSS rules of `@hozo/ui` components the app does not render. The candidate stylesheet covered every class of every package that ships its source, because the candidates are captured before the module graph exists. Once the chunks are rendered, `@hozo/vite` now removes the rules whose classes only unrendered files of such a package use, and renames the stylesheet for its new content. On the dashboard template the CSS went from 14,087 to 9,405 bytes gzip, with the same computed styles in Chromium. Dev is unchanged. A class that reaches the page only from outside the bundle, such as fetched data, keeps its rule if it is written anywhere in the project.
