---
"@hozo/compiler": patch
---

Tailwind's own functions work inside brackets: `p-[--spacing(4)]`, `[--gap:--spacing(4)]`, `bg-[--alpha(red/50%)]` and `--theme(--x)`. They were printed as written, which a browser ignores. Next to `@tailwindcss/vite` they stopped the build with "The --spacing(…) function requires that the `--spacing` theme variable exists", which every project with shadcn/ui's current `Card` met.
