---
'@hozo/vite': patch
---

A transform that arrives before Vite has started the plugin now starts it instead of throwing. During dev, Vite runs `buildStart` only for the client environment, when the server listens; Astro loads its content config through the SSR environment before that, so `astro dev` failed with `Cannot read properties of undefined (reading 'reexportSpecifiers')` and every content collection, Starlight's docs included, was empty and served 404.
