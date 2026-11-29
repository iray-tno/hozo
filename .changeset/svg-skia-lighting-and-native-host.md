---
'@hozo/svg': minor
---

Implement `FeDiffuseLighting`, `FeSpecularLighting`, `FeDistantLight`, `FePointLight`, and `FeSpotLight` in the Skia filter engine, add `renderSvgFilterSceneToPicture`, and wire lazy optional `@shopify/react-native-skia` rendering into Native `<Svg>` whenever a tree contains extended Hozo filter primitives.
