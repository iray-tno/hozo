---
'@hozo/behaviors': patch
'@hozo/patterns': patch
'@hozo/ui': patch
---

`Carousel` takes `picker`: a row of buttons after the slides, one per slide, to go straight to it. Each is named "Slide 2 of 3", and the current one is `aria-current` on the Web and selected on React Native. It is off by default. `@hozo/ui` draws each as an 8-pixel dot inside a 24-pixel target.
