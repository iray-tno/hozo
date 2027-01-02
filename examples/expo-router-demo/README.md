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

## Looking at it on a phone

`app/text-check.tsx` has a numbered box for each way of writing text that React Native was once
left not to draw. Every box should show its number and the name; the screen says which to press.

```sh
pnpm install
pnpm --filter @hozo/compiler build:native
pnpm turbo run build --filter='@hozo/example-expo-router-demo^...'
pnpm --filter @hozo/example-expo-router-demo start
```

Open the printed code with Expo Go for SDK 58, on the same network as the computer, then press
"Check that text is drawn". The app has no native module that Expo Go lacks. A release build is the
stricter check, because a development build reports text outside a `Text` and a release build does
not: add `--no-dev --minify` to `start` for a production bundle.

`start` rewrites `tsconfig.json` and `expo-env.d.ts` and adds a `.gitignore`. Do not commit those.

`test:native-smoke` reads the same boxes on petasos.
