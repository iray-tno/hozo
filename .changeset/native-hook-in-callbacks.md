---
'@hozo/compiler': patch
'@hozo/metro': patch
'@hozo/ui': patch
---

A `dark:` or breakpoint style in a `renderItem`, a `.map` callback or a `useMemo` no longer crashes a React Native app. The hook it needs was written into the callback, which React does not allow; it now goes to the component around it. The value is also added to the dependency list of a `useMemo` or `useCallback`, so the rows follow a theme change. A callback with no component around it is refused at build time.
