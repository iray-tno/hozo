---
'@hozo/maps': patch
---

On the Web, a `Map` marks its box `aria-busy` until the style has loaded. Before then it has no labelled canvas and no list of what is on it, and a screen reader found an empty box with nothing to say it was still loading.
