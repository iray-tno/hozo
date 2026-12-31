---
'@hozo/compiler': patch
'@hozo/primitives': patch
'@hozo/core': patch
---

React Native: an expression on its own, such as `<Button>{label}</Button>` or `<View>{count}</View>`, is drawn when it is text. So is text a component gets through a spread, `<Button {...props} />`. Only text written beside a string, `Tell {name}`, was. Compiled output calls `hozoLooseText` from `@hozo/core` for this, so update the two together.

A caller's text classes also beat a component's own on text written straight in a `View`, as they already did on a `Text`: `<View className={cx('text-gray-900', className)}>Hi</View>`.
