---
"@hozo/cli": patch
---

Validate `hozo mcp` tool arguments against each tool's schema (returning JSON-RPC `-32602` on missing, mistyped, unknown, or flag-like values) and advertise MCP `readOnlyHint` / `destructiveHint` / `idempotentHint` tool annotations in `tools/list`.
