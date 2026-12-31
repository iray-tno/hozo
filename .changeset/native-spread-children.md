---
'@hozo/compiler': patch
---

React Native: a component that takes its children through a spread, such as `const Stack = (props) => <View {...props} className="space-y-2" />`, no longer loses them. Classes that need something written inside the element (`space-*`, `divide-*`, `grid`, `before:`, `after:`) replaced the children with it. Text classes on such a `View`, its own or its caller's, now also reach the text inside, as on the Web.
