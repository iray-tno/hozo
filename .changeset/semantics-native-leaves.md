---
'@hozo/semantics': patch
---

On React Native, using one semantics component no longer loads the rest. `@hozo/semantics` defined its components in its entry, so an app that drew a `Main` or a `Badge` also bundled `Breadcrumb`, `Table`, `Meter` and the disclosure; a screen with one `Main` and one `Badge` drops from 111,848 to 67,377 units of Hozo code in the development bundle.
