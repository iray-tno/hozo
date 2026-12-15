---
"@hozo/charts": patch
"@hozo/a2ui": patch
---

On React Native, a chart's axis text and lines take the surrounding text colour when `textColor` is not given, as they do on the Web: the colour a `text-*` class on an enclosing `View` gives its text, in dark mode too. They were always black. A2UI's charts draw their title, axes and empty states in the theme's text colours.
