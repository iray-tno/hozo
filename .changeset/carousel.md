---
'@hozo/behaviors': patch
'@hozo/patterns': patch
'@hozo/ui': patch
---

Add `Carousel`, slides shown one at a time. On the Web it is a named carousel landmark, with previous and next before the slides, each slide a group named "2 of 3" in a polite live region, and a touch swipe that moves as the buttons do. On React Native the slides page under a finger, previous and next do the same for a screen reader, only the slide shown is in the accessibility tree, and pressing next announces the new position. Nothing rotates on its own. `@hozo/ui` draws it on a surface, with the controls and position in a row above the slides.
