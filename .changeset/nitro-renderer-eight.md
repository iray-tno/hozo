---
'@hozo/compiler': patch
'@hozo/nitro-ui': patch
---

Update the experimental NitroUI target and diagnostics to `nitro-ui-renderer@0.8.0` and `nitro-ui-bundler@0.8.0`. Generated JSX is unchanged. The renderer still lacks accessibility props, so Hozo continues to warn when it drops them.
