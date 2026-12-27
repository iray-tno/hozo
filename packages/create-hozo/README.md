# create-hozo

<!-- generated: package-stability -->
> **Experimental.** It is new, and its options and templates are still being settled. Anything may change in any release. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

Scaffold a new [Hozo](https://iray-tno.github.io/hozo/) project in one command.

```sh
npm create hozo@latest my-app
pnpm create hozo my-app --template vite
pnpm create hozo my-mobile-app --template expo
```

## Templates

| `--template` | Stack | Targets |
| --- | --- | --- |
| `vite` | Vite 8 + React 19 + `@hozo/vite` | Web (default with `--yes`) |
| `expo` | Expo + Expo Router + `@hozo/metro` + `@hozo/ui` | iOS, Android, Web |
| `next` | Next.js 16 + `@hozo/next` | Web |
| `astro` | Astro 7 + `@astrojs/react` + `@hozo/vite` | Web |
| `tanstack-start` | TanStack Start + `@hozo/vite` | Web |
| `dashboard` | Vite + `@hozo/ui`, `@hozo/charts`, `@hozo/form` | Web |
| `a2ui` | Vite + `@hozo/a2ui` + `@hozo/ui` | Web |

## Options

| Flag | Alias | Purpose |
| --- | --- | --- |
| `--template <name>` | `-t` | Template to scaffold |
| `--pm <name>` | | Package manager (`npm`, `pnpm`, `yarn`, `bun`); defaults to invoking manager |
| `--install` / `--no-install` | | Install dependencies after copying (default: `--install`) |
| `--force` | | Allow writing into a non-empty directory without deleting unrelated files |
| `--yes` | `-y` | Accept defaults (`hozo-app`, `vite`) without prompting |
| `--format <text\|json>` | | Machine-readable JSON output (`schemaVersion: 1`) |
| `--list-templates` | | Print available templates and exit |
| `--help` | `-h` | Show usage |
| `--version` | `-v` | Show package version |

In non-TTY environments (scripts, CI, agents), missing arguments never hang:
`create-hozo` exits `2` with an error code (`missing-directory`,
`missing-template`) naming the required flag.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
