# @hozo/webview

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131)]:
  - @hozo/engine@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0

## 0.11.0

### Patch Changes

- [#3019](https://github.com/iray-tno/hozo/pull/3019) [`5fad7c2`](https://github.com/iray-tno/hozo/commit/5fad7c2db15556105cf49c92ed74735f783bbaf0) Thanks [@iray-tno](https://github.com/iray-tno)! - `WebView` now draws its `className` on React Native. It was dropped, so `className="h-96 w-full"` gave a web view with no height. A height in `style` was lost too, in a parent sized by its content. Both now size a box that the web view fills.
- Updated dependencies [[`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b)]:
  - @hozo/engine@0.11.0

## 0.10.1

## 0.10.0

## 0.9.0

## 0.8.0

## 0.7.0

## 0.6.0

## 0.5.1

## 0.5.0

## 0.4.0

### Minor Changes

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

## 0.3.0

### Minor Changes

- [#822](https://github.com/iray-tno/hozo/pull/822) [`575b87f`](https://github.com/iray-tno/hozo/commit/575b87f9941b06fb00a8a5ae553f38d30cd22478) Thanks [@iray-tno](https://github.com/iray-tno)! - New package: `WebView`, which shows web content inside an application. On the Web it is a named, lazily loaded `<iframe>` whose `onMessage` hears only its own frame. On React Native it uses `react-native-webview` when installed, with messages parsed from JSON, and otherwise shows a named link that opens the browser. `title` is required.
