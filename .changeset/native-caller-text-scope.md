---
'@hozo/compiler': patch
---

On React Native, a caller's text classes on a component whose outermost element is a `View` now reach the text inside, as on the Web. `<Card className="text-lg">` styled Card's text on the Web and only its View on Native. They beat the component's own classes on that View and lose to anything nearer the text, as a class on the element does on the Web.
