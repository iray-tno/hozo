---
"@hozo/svg": minor
---

Add the SVG filter scene extractor (`extractSvgFilterScene`, `hasHozoSkiaFilter`) and core Skia `SkImageFilter` graph compiler (`buildSkiaFilterGraph`), including `FeMorphology` (`MakeErode`/`MakeDilate`), `FeDisplacementMap` (`MakeDisplacementMap`), `SourceAlpha`, and all 10 standard filter primitives, with `@shopify/react-native-skia` declared as an optional peer dependency.
