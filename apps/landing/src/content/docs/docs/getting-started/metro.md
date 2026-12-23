---
title: "Metro (React Native, Expo)"
description: "Add Hozo to a React Native or Expo app."
sidebar:
  order: 3
---

**Starting a new app?** Copy the Expo template. It runs on iOS, Android and the
Web, with Expo Router, a form, dark mode and a test already set up:

```sh
npx degit iray-tno/hozo/templates/expo my-app
cd my-app
npm install
npm start
```

To add Hozo to an app you already have:

```sh
npm install --save-dev @hozo/metro @hozo/compiler
npm install @hozo/core
```

```js
// metro.config.js
const { getDefaultConfig } = require('@react-native/metro-config')
const { withHozo } = require('@hozo/metro/config')

// Exported as a promise, which Metro awaits: the project-wide candidate
// module has to be generated before the bundle starts.
module.exports = withHozo(getDefaultConfig(__dirname), { css: 'src/theme.css' })
```

**Expo's starter has no `metro.config.js`.** Expo uses its own default
until a project writes one, so create it, starting from Expo's default
rather than React Native's:

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config')
const { withHozo } = require('@hozo/metro/config')

module.exports = withHozo(getDefaultConfig(__dirname), { css: 'src/theme.css' })
```

That one config covers iOS, Android and the Web. For `expo export --platform web`
and the Web in the dev server, Hozo compiles to DOM elements and CSS, and Expo
puts the CSS in the page. Keep `react-native-web` installed: Expo Router uses it.

The React Native CLI's starter exports
`mergeConfig(getDefaultConfig(__dirname), config)`; wrap that expression in
`withHozo(…)` the same way.

## The stylesheet

`src/theme.css` is the file that holds your design tokens. Hozo reads it;
nothing has to import it. Expo's starter has a `src/global.css` for the Web,
without Tailwind, so write a new file:

```css title="src/theme.css"
@import "tailwindcss";

@theme {
  --color-brand: oklch(62% 0.19 258);
}
```

To use `@hozo/ui`, add its theme import and the TypeScript setting in
[Components](../../components/).

## Android on React Native 0.87

**On React Native 0.87, pin androidx.collection on Android.** This is not
Hozo's bug, but any app on 0.87 can hit it. React Native 0.87 keeps Android's
view registry in androidx.collection's `MutableIntObjectMap`, and the 1.4.0–1.4.2
versions it resolves can lose entries after a run of removals. Views that were
never deleted then stop receiving updates: text stays stale, buttons stop
responding, and logcat says `Unable to find viewState for tag N`.
`examples/native-demo` hit this in about half its runs until it pinned the fix:

```groovy
// android/app/build.gradle
dependencies {
    implementation("androidx.collection:collection:1.4.4")
}
```

React Native 0.88 ships 1.4.4
([reactwg/react-native-releases#1426](https://github.com/reactwg/react-native-releases/issues/1426)),
so the pin is for 0.87 only.

Next: [build a sales dashboard on iOS and Android](../../tutorial-native/).
