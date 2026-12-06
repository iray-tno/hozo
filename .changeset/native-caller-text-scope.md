---
'@hozo/compiler': patch
---

On React Native, a caller's text classes on a component whose outermost element is a `View` now reach the text inside that the compiler cannot see, such as `{children}`. `<Card className="text-lg">{children}</Card>` styled the text on the Web and only the View on Native. Text written in the same file as the container still takes the container's own classes and not the caller's.
