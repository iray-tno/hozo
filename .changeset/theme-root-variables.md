---
"@hozo/tailwind": minor
"@hozo/compiler": minor
---

A theme that points at variables set in `:root` and `.dark`, as shadcn/ui's does, now works on React Native. Hozo read `@theme` alone, so `bg-primary` over `--color-primary: var(--primary)` had no colour there, in light or dark mode. A dark block may be `.dark`, `[data-theme=dark]` or `prefers-color-scheme: dark`.

On both platforms, a radius made from such a variable, like `calc(var(--radius) * 0.8)`, is worked out from the project's value. It fell back to Tailwind's default before, so `@hozo/ui` inside a shadcn/ui project had nearly square corners.

A theme colour that is transparent in part keeps its alpha on React Native, and a project's own `--shadow-*` no longer loses the letter "s" from its value, which broke `inset`.
