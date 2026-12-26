---
'@hozo/compiler': patch
'@hozo/core': patch
'@hozo/primitives': patch
'@hozo/ui': patch
---

On React Native, a text class you pass to a component built on a pressable reaches its label, as it does on the Web. `<Button className="bg-amber-300 text-black">Save</Button>` draws black words now, and `text-2xl` and `font-black` work the same way. This goes for `Button`, for links, and for your own components that put a `className` on a `Pressable`.

The label takes it where the text is a direct child of the pressable. A `Text` inside a `View` inside the pressable keeps the pressable's own text classes, without the ones you pass.
