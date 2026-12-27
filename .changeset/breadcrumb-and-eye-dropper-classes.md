---
'@hozo/compiler': patch
'@hozo/ui': patch
---

`Breadcrumb` uses the `linkClassName` you pass to it. It wrote its own list over yours before. On React Native, `className` works on `Breadcrumb` and `TableBody` as it does on the Web.

A class you pass in `eyeDropperClassName` of `ColorPicker` beats the button's own look, whatever the class is called.
