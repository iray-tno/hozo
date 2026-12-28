---
'@hozo/compiler': minor
'@hozo/patterns': minor
'@hozo/ui': minor
---

React Native: classes passed to an `Alert`, or to a component of your own that is a `View` around `{children}`, now reach every `Text` inside it. Before, the component's own text classes won: with `const Box = ({ children, className }) => <View className={cx('text-white', className)}>{children}</View>` in another file, `<Box className="text-red-500"><Text>Late</Text></Box>` was white.

A `Text`'s own classes still win. Package manifests gain an optional `publishesText`, which an older compiler rejects, so update every `@hozo/*` package together. A component library that writes its own manifest needs no change; writing it again gives its callers the same fix.
