---
"@hozo/compiler": patch
---

A Next.js build no longer fails now and then with `ENOENT: no such file or directory, rename '….json.tmp'`. Turbopack compiles in several processes, and two of them could save Hozo's cache at the same moment under one temporary name.
