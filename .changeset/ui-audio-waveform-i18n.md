---
"@hozo/behaviors": patch
"@hozo/ui": patch
---

Route all user-facing strings and announcements in `AudioWaveform` through `useHozoMessage` (`hozo.audioWaveform.*`), matching the other `@hozo/ui` viewer components, and add `role="status"` live region semantics and Playwright browser interaction tests.
