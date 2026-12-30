---
"@hozo/ui": patch
---

Restore keyboard focus when removing items in `AudioWaveform` (marker deletion and `Clear range`) and `ImageAnnotator` (annotation deletion): focus moves to the next remaining item, or the previous item when removing the last, or the toolbar add/start button when none remain.
