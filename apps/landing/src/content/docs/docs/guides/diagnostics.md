---
title: "Diagnostics in builds, CI and agents"
description: "Where diagnostics appear, how to check a whole project in CI, and the MCP server for coding agents."
sidebar:
  order: 6
---

Every build prints Hozo's diagnostics: `@hozo/vite` warns per file, and `@hozo/metro` stops on an error.

Warnings about files in `node_modules` are left out. They come from packages that ship source, such as `@hozo/ui`, and you can't edit those files. An error in one still stops the build. A Vite build or Metro bundle that left warnings out ends with one line counting them. To see them, for example while working on a library from inside an app, set `HOZO_SHOW_DEPENDENCY_WARNINGS=1`.

The first time a build raises a code, it prints a link to that code in the [diagnostics reference](../../reference/diagnostics/): what it means, and a source that raises it. `npx @hozo/cli explain CODE` prints the same in a terminal.

To check a whole project without building it, for an agent's loop or for CI, run the audit:

```sh
npx @hozo/cli dry-fit . --format json
```

Each finding carries its `file`, `location.line` and `location.column`, its `code` and `severity`, and a message that says what to change. For example, a `role="heading"` with no `aria-level` produces `ARIA_INCOMPLETE_PATTERN`.

There is no editor or linter plugin, and none is planned (#263). The diagnostics already reach whoever runs the build, and in an agent-driven loop that is the agent.

## MCP server for coding agents

For MCP clients that cannot run `hozo` directly from a shell, `@hozo/cli` also serves the read-only inspection commands over stdio:

```json
{
  "mcpServers": {
    "hozo": {
      "command": "npx",
      "args": ["@hozo/cli", "mcp"]
    }
  }
}
```

The server exposes five read-only tools (each marked with MCP `readOnlyHint: true`, returning both text and `structuredContent` matching `--format json`):

- `hozo_show` — compile one file and inspect Web JSX/CSS, Native JSX/StyleSheet, and diagnostics (`hozo show <file>`)
- `hozo_explain` — look up any Hozo diagnostic code (`hozo explain [CODE]`)
- `hozo_square` — check project setup and compile diagnostics without modifying files (`hozo square [project]`)
- `hozo_spec` — query `@hozo/ui` / `@hozo/core` component specs, theme tokens, types, or the `@hozo/a2ui` catalog JSON Schema (`hozo spec ...`)
- `hozo_widget` — compile a declarative Hozo TSX widget to standalone SwiftUI (WidgetKit / AppIntents / Live Activities) and/or Android Jetpack Glance 1.1 source and inspect diagnostics without writing files (`hozo widget <file>`; see [Widgets](../../renderers/widgets/))

Write commands (`init`, `add`, `dry-fit --fix`, `widget --out`) stay shell-only so the host environment's file-write permissions remain in control.
