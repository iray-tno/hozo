---
'@hozo/compiler': minor
'@hozo/primitives': minor
'@hozo/patterns': minor
---

React Native: classes passed to a `Button`, a `Checkbox` or a `Switch` now reach every `Text` inside it, and so do the component's own disabled colours. Before, only bare words took them: `<Button className="text-red-500"><Text>Save</Text></Button>` kept the button's own colour, and a component of your own that draws the label got none of the button's text styles.

A `Text`'s own classes still win. This also holds for a component you write on `Pressable`. The compiled output needs `@hozo/primitives` and `@hozo/patterns` of this version, so update every `@hozo/*` package together.
