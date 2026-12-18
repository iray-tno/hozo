# Hozo + Expo Router fixture

This app is both a minimal integration example and a regression test. It imports the real
`expo-router` package, passes its generated router object to `ExpoRouterNavigationProvider`, and
exports production Web and Android bundles through Expo's Metro configuration wrapped by
`@hozo/metro`.

```sh
pnpm --filter @hozo/example-expo-router-demo test
pnpm --filter @hozo/example-expo-router-demo build
```

The fixture intentionally does not claim typed Hozo destinations; that work is tracked separately
in #328.

`test:web` exports the Web build and drives it in Chrome (set `CHROME_PATH` if Chrome is not in a
standard place): navigation from Hozo's links into Expo Router, and `app/components.tsx`, which
holds a `Dialog`, a `SortableList`, a `WindowedTable` and a `@hozo/ui` button. It fails on any
console error.

```sh
pnpm --filter @hozo/example-expo-router-demo test:web
```
