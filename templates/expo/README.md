# Hozo + Expo

One app for iOS, Android and the Web: Expo SDK 58, Expo Router and Hozo, with every package from npm. It has two screens, a list of guests and a form that adds one, and follows the system's light or dark mode.

## Run it

```sh
npx degit iray-tno/hozo/templates/expo my-app
cd my-app
npm install
npm start
```

Then press `a` for Android, `i` for iOS or `w` for the Web. Android needs an emulator or a phone, and iOS needs a Mac with Xcode or an iPhone.

```sh
npm test            # Jest and React Native Testing Library
npm run typecheck
```

## What is where

| File | What it does |
| --- | --- |
| `metro.config.js` | Adds Hozo to Expo's Metro config, for all three platforms. |
| `src/theme.css` | Tailwind and the tokens `@hozo/ui` uses. Hozo reads it; nothing imports it. |
| `src/app/_layout.tsx` | Connects Hozo's links to Expo Router, and the header to light and dark mode. |
| `src/app/index.tsx`, `src/app/invite.tsx` | The two screens. |
| `src/ContactForm.tsx` | The form, and `src/ContactForm.test.tsx` its test. |

Before you publish the app, change `name`, `slug` and `scheme` in `app.json`, and add an icon.

The [Metro guide](https://iray-tno.github.io/hozo/docs/getting-started/metro/) explains the setup, and the [testing guide](https://iray-tno.github.io/hozo/docs/guides/testing/) the test. This directory's `@hozo/*` versions are written by `scripts/template-metadata.mjs` in the Hozo repository at each release.
