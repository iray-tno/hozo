---
'@hozo/behaviors': minor
'@hozo/native': minor
'@hozo/patterns': minor
---

Android: with a hardware keyboard, Alt+Up and Alt+Down move the focused row of a vertical `SortableList`, and Up and Down change a focused `Slider`. React Native does not pass these keys to JavaScript, so this needs the optional `@hozo/native`: call `setFocusedArrowBinder(bindFocusedArrows)` before mounting the app.
