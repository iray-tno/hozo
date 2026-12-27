---
'@hozo/compiler': patch
'@hozo/patterns': minor
'@hozo/ui': patch
---

More `@hozo/ui` components let a class you pass beat their own look, whatever the class is called, on the Web and on React Native: every class prop of `Carousel`, and `className` of `AlertDialog`, `CheckboxGroup`, `RadioGroup`, `Slider`, `Tabs` and `Toaster`. `<Slider className="w-12">` changed nothing, because the component has `w-full` and Tailwind writes that later; `w-px` did work.

On the Web the same now holds for your own wrapper of a built component when its classes make the element scroll (`cx('max-h-60 overflow-y-auto', className)`) or say `flex` without a direction.

A class that had no effect until now can start to apply. The component's `hover:`, `disabled:` and other states still win over it.

**Breaking:** a `@hozo/compiler` older than this release rejects the new `@hozo/patterns` manifest as invalid. Upgrade `@hozo/*` together.
