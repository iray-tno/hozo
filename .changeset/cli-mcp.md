---
"@hozo/cli": patch
---

Add `hozo mcp`, a Model Context Protocol server over stdio for clients that cannot run `hozo` from a shell. Its tools are `hozo_show`, `hozo_explain`, `hozo_square` and `hozo_spec`, and each returns the same JSON report as the command with `--format json`. Commands that write files are not exposed.
