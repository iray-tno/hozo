---
'@hozo/compiler': patch
---

React Native: a component that spreads its props onto an element now draws the `className` its caller passes, as on the Web: `const Box = (props) => <View {...props} />`, used as `<Box className="p-4" />`. The class was ignored without a warning. This covers a component's props or the rest of them, on an element with no `className` of its own.
