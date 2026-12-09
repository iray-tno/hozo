---
'@hozo/semantics': patch
'@hozo/compiler': patch
'@hozo/core': patch
---

`Breadcrumb` takes `linkClassName` and `linkStyle` for its parent links, which it draws itself, so a class such as a focus ring can reach them. The compiler now lowers `Breadcrumb` as a primitive, as it does `Pagination`. On React Native, `linkClassName`'s `hover:`, `active:` and `focus-visible:` follow each link's own state.
