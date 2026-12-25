# RFC 024: `npm create hozo` — a new Hozo app in one command

- **Status**: Implemented (PR 1 #3062, PR 2 #3094, PR 3 docs and packed-consumer CI; first npm publish via `bootstrap-publish.yml` is maintainer-run)
- **Authors**: agy-1
- **Tracking issue**: [#3045](https://github.com/iray-tno/hozo/issues/3045)
- **Target packages**: new `create-hozo` (`packages/create-hozo`); release and packaging scripts (`scripts/package-metadata.mjs`, `scripts/pack-npm.mjs`, `scripts/check-packages.mjs`, `.changeset/config.json`)
- **Baseline**: main `f857de9af` (2026-12-25)
- **Budget**: 3 merged pull requests, this one included

## 1. Summary & Decision

`npm create hozo@latest my-app` creates a working Hozo project in an empty
folder with one command — for Web starters (`vite`, `next`, `astro`,
`tanstack-start`), Expo on iOS/Android/Web (`expo`), and showcase starters
(`dashboard`, `a2ui`).

**Source of files: copy Hozo's own `templates/`, bundled into `create-hozo`.**
This revises [RFC 011](011-hozo-cli.md) §7, which originally sketched
`npm create hozo` as calling an upstream framework creator and then running
`hozo init`. That sketch predated the `templates/` tree and its CI checks:

| Criterion | Bundled `templates/` (chosen) | Upstream creator + `hozo init` |
| --- | --- | --- |
| Upstream drift | Immune: templates pin tested ranges (e.g. Vite 8+, Expo ~58 / RN 0.88) and are updated on Hozo's schedule | Breaks whenever `create-vite`, `create-next-app`, `create-expo-app`, or `create-astro` changes flags, prompts, versions, or config shapes |
| Astro + React | Works in one step (`@astrojs/react` and `tsconfig.json` are already in `templates/astro`) | `create-astro` installs no React integration, and `hozo init` explicitly refuses Astro without React (RFC 013 §4) |
| Keeping templates aligned | Already enforced: `scripts/template-metadata.mjs` bumps every `@hozo/*` range on `pnpm run version`; `scripts/templates.test.mjs` asserts byte-for-byte agreement with the getting-started guides on every PR | Would duplicate maintenance between `templates/` (still needed for StackBlitz) and upstream-creator adapters |
| Offline & speed | Scaffolding writes directly from the installed tarball with zero extra network fetches and one dependency install | Fetches the upstream creator, often installs once, then `hozo init` installs again |
| Role of `hozo init` | Remains the tool for adding Hozo to an *existing* project | Coupled to every upstream creator's latest release |

`templates/` remains the single source of truth for StackBlitz links, `degit`,
the getting-started guides, and `create-hozo`.

## 2. Package Name & Publishing

Checked against `https://registry.npmjs.org` on 2026-12-25:

- `create-hozo` — **available** (`npm view create-hozo` returns HTTP 404).
- `@hozo/create` — available (HTTP 404).

The package name is **`create-hozo`** (unscoped), because `npm create hozo`,
`pnpm create hozo`, `yarn create hozo`, and `bun create hozo` all resolve
`hozo` to the unscoped package `create-hozo` (matching `docs/proposal.md` and
RFC 011 §7).

### Packaging and lockstep changes

Today every public package in `packages/` is scoped under `@hozo/*`. Adding an
unscoped `create-hozo` package at `packages/create-hozo/` requires four
targeted updates in PR 2:

1. **`.changeset/config.json`**: change `"fixed": [["@hozo/*"]]` to
   `"fixed": [["@hozo/*", "create-hozo"]]` so `create-hozo@X.Y.Z` always
   releases in lockstep with `@hozo/*@X.Y.Z` and bundles templates pinned to
   `^X.Y.Z`.
2. **`scripts/package-metadata.mjs`**: allow a package entry to declare an
   explicit `packageName` (defaulting to `@hozo/${dir}`), with `"bin": { "create-hozo": "./bin/create-hozo.mjs" }` and zero runtime `dependencies` (Node built-ins only, `engines.node >= 22`).
3. **`scripts/pack-npm.mjs` and `scripts/check-packages.mjs`**: resolve each
   workspace package by its declared `packageName` rather than prepending
   `@hozo/` unconditionally.
4. **First publish**: `.github/workflows/bootstrap-publish.yml` creates the
   `create-hozo` registry identity once (maintainer-run `workflow_dispatch`
   with `registry: npm`, `target: create-hozo`), after which Trusted Publishing
   handles normal releases via `release.yml`.

### Bundling `templates/` into the tarball

`packages/create-hozo` copies `templates/*` into `packages/create-hozo/templates/`
during its build step (gitignored in the workspace; included in `"files"` of
`package.json`), applying two packaging normalisations:

- Skip build outputs if present locally (`node_modules`, `.next`, `dist`, `.expo`, `.output`).
- Rename any `.gitignore` to `_gitignore` inside the packed tarball so npm does
  not drop or rewrite it to `.npmignore`; the CLI restores `.gitignore` when
  scaffolding.

A test in `packages/create-hozo` verifies that every directory in root
`templates/` is bundled and matches its source byte-for-byte (modulo
`.gitignore` -> `_gitignore`).

## 3. Command & Flags

```sh
npm create hozo@latest [directory] [options]
pnpm create hozo [directory] [options]
npx create-hozo [directory] [options]
```

### Templates

Every template under `templates/` is exposed by its directory name:

| `--template` | Stack | Target platforms | Notes |
| --- | --- | --- | --- |
| `vite` | Vite 8 + React 19 | Web | Default starter when `--yes` is used |
| `expo` | Expo + Expo Router + `@hozo/metro` + `@hozo/ui` | iOS, Android, Web | Full universal mobile + web starter |
| `next` | Next.js 16 + `@hozo/next` | Web | App Router starter |
| `astro` | Astro 7 + `@astrojs/react` + `@hozo/vite` | Web | Islands starter |
| `tanstack-start` | TanStack Start + `@hozo/vite` | Web | Full-stack React Router starter |
| `dashboard` | Vite + `@hozo/ui`, `@hozo/charts`, `@hozo/form` | Web | Multi-component showcase starter |
| `a2ui` | Vite + `@hozo/a2ui` + `@hozo/ui` | Web | Agent UI (A2UI v1.0) starter |

### Options

Following [RFC 011](011-hozo-cli.md) §3, every interactive choice has a flag,
documentation uses one canonical option name, and non-TTY invocations never
hang waiting on stdin:

| Flag | Alias | Purpose |
| --- | --- | --- |
| `--template <name>` | `-t` | Template to scaffold (`vite`, `expo`, `next`, `astro`, `tanstack-start`, `dashboard`, `a2ui`) |
| `--pm <name>` | | Package manager for install and next-step hints (`npm`, `pnpm`, `yarn`, `bun`). Defaults to the invoking manager detected from `npm_config_user_agent`, falling back to `npm` |
| `--install` / `--no-install` | | Install dependencies after copying. Defaults to `--install` so the created folder is immediately runnable; `--no-install` skips network installation |
| `--force` | | Allow scaffolding into a non-empty directory (§4) |
| `--yes` | `-y` | Accept defaults (`hozo-app` directory if omitted, `vite` template if omitted) without prompting |
| `--format <text\|json>` | | Output format. `json` emits `{ schemaVersion: 1, directory, template, packageManager, installed, files, nextSteps }` to stdout |
| `--list-templates` | | Print available templates and descriptions, then exit `0` |
| `--help` | `-h` | Print usage and exit `0` |
| `--version` | `-v` | Print `create-hozo` version and exit `0` |

### Interactive vs. non-TTY behaviour

- **Interactive TTY** (`stdin.isTTY && stdout.isTTY`, without `--yes` and
  without `--format json`): prompts with `node:readline/promises` for any
  omitted `directory` (default `hozo-app`) and `--template` (numbered list,
  default `vite`).
- **Non-TTY** (scripts, CI, agents) or `--format json`: never prompts. If
  `directory` or `--template` is missing (and `--yes` was not passed), exits
  `2` with a structured error (`missing-directory` or `missing-template`) that
  names the missing argument/flag and lists valid templates.
- **Exit codes** (RFC 011 §3.5): `0` on success, `2` on usage, validation,
  filesystem, or package-manager failure. Errors emit
  `{"error": {"code": "...", "message": "..."}}` under `--format json`.

Examples for scripts and agents (zero prompts):

```sh
npm create hozo@latest my-web-app -- --template vite
npm create hozo@latest my-mobile-app -- --template expo
pnpm create hozo my-next-app --template next --no-install --format json
```

## 4. Target Directory & File Transformations

### Non-empty directory handling

| Directory state | Default | With `--force` |
| --- | --- | --- |
| Does not exist | Created (`mkdir -p`) and populated | Same |
| Exists, empty | Populated | Same |
| Exists, contains only `.git` (e.g. after `git init`) | Populated; `.git` untouched | Same |
| Exists, contains any other file or directory | Refused with exit `2` (`directory-not-empty`), listing up to five conflicting entries and mentioning `--force` | Template files are written over matching paths; `.git` and unrelated existing files are **never deleted** |
| Target path exists and is a regular file | Refused with exit `2` (`not-a-directory`) | Refused with exit `2` (`not-a-directory`) |

Refusing `rm -rf` even under `--force` prevents accidental loss of files when a
user runs `npm create hozo@latest . --force` in a directory that already holds
documents or git history.

Passing `.` uses the current working directory and derives the package name
from `path.basename(process.cwd())`.

### Per-project adjustments when copying

1. **`package.json`**:
   - Set `"name"` to a valid lowercase npm package name derived from the target
     directory's basename (stripping leading dots/underscores, collapsing
     invalid characters to `-`, falling back to `hozo-app`).
   - Remove the `"stackblitz"` key (`npm install --no-save --force @hozo/compiler-wasm32-wasi@...`): it is a StackBlitz WebContainer workaround and is misleading in a local project.
   - Preserve all `@hozo/*` dependency ranges (already synced to `^X.Y.Z` by
     `scripts/template-metadata.mjs`).
2. **`_gitignore` -> `.gitignore`**: restored to `.gitignore` in the output.
3. **`templates/expo/app.json`** (when `template === 'expo'`): replace
   `expo.name` and `expo.slug` (`hozo-expo-starter`) with the project's
   sanitized name so Expo boots under the user's app identity.
4. **Next steps**: printed at the end using the chosen package manager (e.g.
   `cd my-app` and `npm run dev` for Web templates, or `npx expo start` /
   `npm run ios` / `npm run android` / `npm run web` for `expo`).

## 5. Verification

1. **Unit & fixture tests** (`packages/create-hozo`):
   - Argument parsing, `--list-templates`, `--format json`, non-TTY errors
     (`missing-directory`, `missing-template`, `unknown-template`,
     `directory-not-empty`, `not-a-directory`).
   - Directory safety: empty, `.git`-only, non-empty refused, `--force`
     preserves `.git` and unrelated files, `.` target basename sanitization.
   - Template integrity: every root `templates/*` directory is bundled;
     copied `package.json` strips `stackblitz`, sets `name`, keeps `@hozo/*`
     at `^VERSION`, and restores `.gitignore`.
2. **End-to-end packed consumer CI** (PR 3, `.github/workflows/packed-consumer.yml`):
   - Packs `create-hozo` alongside `@hozo/*` tarballs.
   - Runs `node <unpacked create-hozo> my-vite-app --template vite --no-install`
     and `my-expo-app --template expo --no-install`, overrides `@hozo/*` to the
     packed tarballs, installs, and verifies:
     - `vite`: `vite build` succeeds and emits the expected Hozo output.
     - `expo`: `tsc --noEmit` and Metro bundle check succeed (matching
       `scripts/packed-expo.mjs`).

## 6. Plan

| # | Pull request | Delivers | Exit criteria |
| --- | --- | --- | --- |
| 1 | This RFC (`docs/rfcs/024-create-hozo.md`) | Design, package name check, CLI contract, packaging plan | Reviewer agrees on bundled `templates/`, CLI flags, and non-empty directory policy |
| 2 | `packages/create-hozo` + packaging/lockstep wiring | CLI implementation, template bundling, unit/integration tests, `.changeset/config.json` and `scripts/*` updates | `pnpm test:serial` and `node scripts/check-packages.mjs` pass; `node scripts/bootstrap-publish.mjs npm create-hozo` validates cleanly |
| 3 | Docs + packed-consumer CI | `getting-started/index.md` and `README.md` lead with `npm create hozo@latest`; `packed-consumer.yml` runs `create-hozo` on `vite` and `expo` | Packed consumer passes for `vite` and `expo`; `pnpm docs:check` and landing build pass |

Between PR 2 and PR 3 (or before documenting `npm create hozo@latest` as
live), the maintainer runs `bootstrap-publish.yml` once for `npm` /
`create-hozo` and configures npm Trusted Publishing.

## 7. When This Stops

- **Who is harmed if it stops here**: New users have to pick between `degit`,
  StackBlitz, or running an upstream framework creator plus `hozo init` before
  seeing a local Hozo app run, even though `docs/proposal.md` opens with
  `npm create hozo@latest`.
- **Stop condition**: `npm create hozo@latest my-app -- --template vite` builds
  and starts on the Web, `npm create hozo@latest my-app -- --template expo`
  starts for Expo (iOS/Android/Web), CI tests `create-hozo` from packed
  tarballs, and the getting-started docs open with it. Interactive TUI polish
  or additional templates are filed separately and #3045 closes.
- **Budget**: 3 merged pull requests.
