---
'@hozo/next': patch
---

`withHozo` now registers a CommonJS loader entry, `loader.cjs`, which loads the same loader. webpack `import()`s a loader from an ES module package, and in a WebContainer such as StackBlitz that `import()` failed with "Failed to fetch dynamically imported module", so `next dev --webpack` could not compile any page there. Turbopack and webpack builds elsewhere are unchanged.
