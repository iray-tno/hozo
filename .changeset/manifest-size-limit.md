---
"@hozo/compiler": patch
"@hozo/vite": patch
"@hozo/metro": patch
"@hozo/next": patch
---

Raise the `hozo.manifest.json` size cap from 64 KiB to 256 KiB via a shared `OWNER_MANIFEST_MAX_BYTES` constant across `@hozo/compiler`, `@hozo/vite`, `@hozo/metro`, and `@hozo/next`, giving large component libraries like `@hozo/ui` (currently 63.8 KiB) headroom without inconsistent per-adapter limits.
