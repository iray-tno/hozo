// Bare React Native projects using `@react-native/babel-preset` omit
// `@babel/plugin-transform-export-namespace-from`, so Metro fails to transform
// `zod@4`'s ESM entry (`export * as core from "../core/index.js"`). Loading
// `zod` via `require()` selects its CommonJS `"require"` export (`index.cjs`),
// which already lowers namespace re-exports and bundles cleanly in both bare
// React Native and Expo with no extra Babel configuration.
module.exports = require('zod')
