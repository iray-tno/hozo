---
'@hozo/form': patch
'@hozo/patterns': patch
'@hozo/primitives': patch
'@hozo/ui': patch
---

Fixes on React Native, found by using the components on a phone:

- `NativeSelect` shows its choices on Android in a sheet at the bottom of the screen. They were unstyled rows with no background at the top of it, the first under the status bar.
- `Toaster` puts toasts at the bottom of the screen, clear of the home indicator. They were drawn where the `Toaster` was written. Put `PortalProvider` from `@hozo/behaviors` around the app: without one, they are at the bottom of the view the `Toaster` is in.
- A text field keeps its padding when it is focused on Android. The focus ring moved its text and caret to the left.
- `Carousel` keeps its dots under the slides in a column with room to spare. The slides took all the height.
- `Drawer` has no border, and no line of the page shows along the edge it stands on.
