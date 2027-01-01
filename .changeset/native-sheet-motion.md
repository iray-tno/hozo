---
'@hozo/patterns': patch
'@hozo/ui': patch
---

On React Native, a BottomSheet or Drawer slides in over a scrim that fades, where the scrim used to come in from the edge with it. Both leave the way they came. A BottomSheet with more than one stop follows its handle again: the drag never began, so touching the handle only jumped the sheet to its next stop, and that move is now a slide. A sheet or drawer dragged away goes back when its owner keeps it open.
