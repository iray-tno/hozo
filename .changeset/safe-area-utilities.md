---
'@hozo/compiler': minor
'@hozo/tailwind': minor
---

Add safe-area classes on both platforms, with the names NativeWind and `tailwindcss-safe-area` use: `p-safe`, `pt-safe`, `pb-safe-or-4` (the inset, and at least `4`) and `bottom-safe-offset-2` (the inset, and `2` more), for padding, margin and offsets. Before, they did nothing.

On React Native, Tailwind's own spelling now works on more than padding: `mt-[env(safe-area-inset-top)]` and `bottom-[env(safe-area-inset-bottom)]` failed the build, and so did `pt-[max(env(safe-area-inset-top),1rem)]`. A padding that wins over an inset on the Web, as in `pt-[env(safe-area-inset-top)] pt-4`, now wins there too; before, the inset always did.

On the Web, `--spacing(4)` inside a longer expression is written as pixels, as `p-4` is, so it no longer needs `--spacing` to be on the page.
