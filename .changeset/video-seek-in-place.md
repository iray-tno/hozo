---
'@hozo/media': patch
---

Android: `seekTo` on a paused `Video` draws its frame again when the player is already there. Android can lose a paused video's first frame while it loads. With a `poster`, seeking to the start then took the poster away and left a black view until playback.
