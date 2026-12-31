# @hozo/cli

<!-- generated: package-stability -->
> **Stable.** A breaking change comes only in a minor release, and the changelog says what to do about it. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

`hozo`, one command for Hozo's command-line tools ([RFC 011](../../docs/rfcs/011-hozo-cli.md)).

```sh
npx @hozo/cli dry-fit .                          # what Hozo would do with this React Native checkout
npx @hozo/cli dry-fit . --fail-on error --output hozo-audit.json
npx @hozo/cli dry-fit --help                     # every option
npx @hozo/cli init --write                       # add Hozo to a Vite, TanStack Start, Astro, Next.js, Metro or Storybook project
npx @hozo/cli square                             # once Hozo is installed: is the setup right, and the code?
npx @hozo/cli square --format json > hozo-square.json        # a baseline, then in CI:
npx @hozo/cli square --compare hozo-square.json --fail-on new-errors
npx @hozo/cli a11y-report hozo-square.json > review.md       # static accessibility review report (Markdown or --format json)
npx @hozo/cli add button --write                # copy @hozo/ui's Button into the project, to own and edit
npx @hozo/cli spec Button --format json         # inspect props, defaults, slots, and referenced types offline
npx @hozo/cli spec tokens accent                # inspect @hozo/ui/theme.css semantic tokens
npx @hozo/cli spec a2ui --format json           # export the @hozo/a2ui JSON Schema 2020-12 catalog offline
npx @hozo/cli widget src/StatusWidget.tsx --scaffold --out ./widgets
npx @hozo/cli mcp                                # the read-only commands as MCP tools, for a client with no shell
```

| Command | Alias | Does |
| --- | --- | --- |
| `hozo dry-fit` | `migration-audit` | Before adoption: lowers a checkout without installing anything and reports what Hozo would do. Options and report as [`@hozo/migration-audit`](../migration-audit/README.md) |
| `hozo square [project]` | `doctor` | After adoption: checks that every `@hozo/*` package is at one version, nested copies included, and that what each one needs beside it (`react-native`, `react`, Expo's modules) is installed within the range it declares; that each bundler config (Vite, Astro, Next.js, Metro, Storybook) uses its Hozo adapter, with `hozo()` before React's plugin; that the stylesheet Hozo reads imports Tailwind, and `@hozo/ui`'s theme when it is installed; that Metro's saved state is newer than its config and than each project component whose text classes it read; that every file importing `@hozo/*` was in the last candidate scan; and that every theme token an `@hozo/ui` component names, copied by `hozo add` or installed and imported, is defined by the theme the stylesheet resolves (an undefined one is an error: its classes compile to nothing), with each copy `@hozo/ui` has moved on from reported as `info`, which never fails. These setup checks read files and load nothing, so they print even when the install is what is broken. Then the code: the `dry-fit` audit on the project, against the stylesheet the setup found, its report embedded in the JSON as `code.report`. A fatal setup finding (no adapter) skips the code and says so. The code compiles with the compiler the CLI brings; when the project builds with another version, a warning names both and the `npx @hozo/cli@<version>` that matches. `--setup` (setup only), `--compare <report>` (a `square` or `dry-fit` JSON report), `--fail-on none|warning|error|new-errors` (default `error`), `--format json` |
| `hozo a11y-report <report>` | | Renders a static accessibility review report (scope and gaps, observations mapped to WCAG 2.2 / WCAG2ICT review questions, and a human screen-reader/keyboard checklist) from one saved `hozo dry-fit --format json` (audit schema 3) or `hozo square --format json` (square schema 1) report ([RFC 025](../../docs/rfcs/025-app-accessibility-report.md)). Offline, loads no compiler addon, never asserts conformance, and treats the input as untrusted (omitting snippets, interpolated messages, absolute paths, repository URLs and command lines). `--format markdown\|json` (default `markdown`); exits `0` for complete or partial assessments and `2` for invalid input or `not-assessed` reports |
| `hozo manifest` | | Builds a component package's `hozo.manifest.json`, or `--check`s it. See [`@hozo/compiler`](../compiler/README.md#a-component-packages-manifest) |
| `hozo links` | | Generates or `--check`s the Universal Links and App Links verification files from `hozo-links.json`. Needs `@hozo/navigation` installed. See [`@hozo/navigation`](../navigation/README.md) |
| `hozo show <file>` | | Prints what one file compiles to: the Web JSX and CSS, the React Native JSX and StyleSheet, each class list with its route (compiled, conditional, applied by its pattern owner with its state, handed to a component, or resolved at runtime, with state on Native by its pattern owner or by a Pressable, Link or TextInput itself) and every class that did not compile on a platform, with why (no Tailwind rule in this theme, refused or not wired on Native, not a Tailwind class), and each diagnostic with its line, column and backend. The REPL's output, with the project's theme: read from the stylesheet its bundler config names, or `--css`. `--web` / `--native`, `--fail-on none\|warning\|error` (default `none`), `--format json` |
| `hozo widget <file>` | | Compiles purely declarative Hozo widget components (`props -> JSX`, typed props, no React hooks or JS event handlers) into standalone Apple SwiftUI (`.swift`) and/or Android Jetpack Glance 1.1 (`.kt`) source files, reading the project's Tailwind `@theme` (including paired `--dark` semantic tokens) from `--css` or the bundler config. Supports `--target swiftui\|glance\|both`, `--out <dir>`, `--check` (CI drift verification), `--package <name>`, `--scaffold`, `--scaffold-kind widget\|app-intent\|live-activity`, `--families <list>`, `--css <file>`, `--fail-on none\|warning\|error` (default `error`), and `--format text\|json` |
| `hozo init` | | Adds Hozo to a project that already builds ([RFC 013](../../docs/rfcs/013-hozo-init.md)): installs `@hozo/core`, the adapter and `@hozo/compiler` (and `@hozo/ui` with `--ui`) at this CLI's version with the project's package manager; uses the stylesheet the build already imports Tailwind from, or `--css <file>`, or creates `src/theme.css`, and always passes it as `css`; adds `hozo()` first in the config's plugins, with `preflight: false` when Tailwind is already in the build; with `@hozo/ui`, sets `allowImportingTsExtensions` in `tsconfig.json`, which its source needs, or says to when it cannot; then runs `square --setup`. Edits Vite, TanStack Start and Astro configs (`hozo()` first in `plugins`), and Next.js and Metro configs (the exported expression wrapped in `withHozo(…)`), and creates `metro.config.js` from `expo/metro-config` for an Expo project that has none, and adds `@hozo/storybook` with its options last in a Vite-based Storybook's `addons` (not beside a Vite config, which Storybook already builds with); by insertion only: a config whose shape it does not recognise is not edited, and it prints the lines to add and exits `2`, as it does for an `@hozo/*` package at another version, Astro without `@astrojs/react`, and a stack it does not edit yet. A dry run unless `--write`, under the write contract; `--no-install` edits and prints the install commands. Exits `1` when `square` finds a setup error after the edits. `--format json` |
| `hozo add <component>...` | | Copies an `@hozo/ui` component into the project as source ([RFC 012](../../docs/rfcs/012-hozo-add.md)), with the relative files it imports, each starting with a line naming its origin (`// hozo add: @hozo/ui@<version> src/<file> sha256:<hash>`). Names are file names (`button`, `date-picker`) or component names (`badge`, `checkbox`); `theme` copies `@hozo/ui`'s `theme.css` (its origin line a CSS comment), and with `--imports` changes the stylesheet Hozo reads to import the copy, under the write contract, or prints the line to change and exits `2` when it cannot tell which line; once nothing imports `@hozo/ui`, it says the package can be removed (it does not remove it). The destination is `"hozo": { "components" }` in `package.json` or `"components"` in `hozo.json`, never both; else `src/components/ui`, or `components/ui` without `src`. Callers are not changed unless `--imports`: it lists each file importing the component from `@hozo/ui`, with the import that takes it from the copy (`import { HozoButton as Button } from './components/ui/button'`), and `--imports` makes that change, keeping any other name the statement imports from `@hozo/ui`, under the write contract; and any package the copy imports that `package.json` does not declare, with the install command. A dry run unless `--write`; a file it did not create is not overwritten without `--force`, and an existing copy is left as it is. `--list` gives every component and each copy's state (`current`, `edited`, `upstream-newer`). `--diff <component>` shows what changed upstream since the copy was made and, separately, what the project changed, with a note for any state class (`focus-visible:`, `disabled:`, `aria-*:`, `data-*:`) the copy dropped; the release the copy came from is fetched from the registry once and kept in `node_modules/.hozo/upstream`, and without it the two-way comparison is shown with the reason. `--update <component> --write` replaces each copy the project has not edited with the installed `@hozo/ui` and creates any file its closure gained; an edited copy is shown, never merged, and exits `2` (`--force` replaces it). `--format json` |
| `hozo explain [CODE]` | | Explains a diagnostic code: what it means, a source that raises it, and the compiler's message for that source. Without a code, lists every code. Reads the catalog `@hozo/compiler` ships; no compile, no network |
| `hozo spec [Component\|tokens\|types\|a2ui]` | | Inspects `@hozo/ui` component props, defaults, styling slots, supporting types, and `@hozo/ui/theme.css` semantic tokens from the installed `@hozo/ui/spec.json`, or exports the `@hozo/a2ui` semantic catalog JSON Schema 2020-12 (`hozo spec a2ui [Component]`). Supports `--format text\|json\|md` and `--project <dir>`; offline, loads no compiler addon or React |
| `hozo mcp` | | Serves the read-only commands as [Model Context Protocol](https://modelcontextprotocol.io) tools over stdio, for an MCP client that cannot run `hozo` from a shell: `hozo_show`, `hozo_explain`, `hozo_square` (with `--fail-on none`, so findings are a report, not a failed call), `hozo_spec`, and `hozo_widget` (with `--fail-on none` and no file writing). Each returns the command's `--format json` report unchanged, as text and as structured content; a command that exits `2` is a tool error carrying its `{"error"}`. Commands that write files are not tools. Paths are relative to the directory the client starts it in. No dependency beyond the CLI's own. A client config: `{"command": "npx", "args": ["@hozo/cli", "mcp"]}` |

For a new app in an empty folder, use
[`npm create hozo@latest`](https://www.npmjs.com/package/create-hozo) instead of `hozo init`:
it copies a finished template. `hozo init` is for a project that already builds.

`hozo-migration-audit`, `hozo-manifest` and `hozo-links` still work for one minor release, with the
same stdout; each adds one deprecation line on stderr.

## Copy a sign-in screen

In a project configured for `@hozo/ui` and its theme, run:

```sh
hozo add --list
hozo add screen/sign-in
hozo add screen/sign-in --write
```

The preview reports files and any missing dependencies. The last command
creates `src/screens/sign-in/`, or `screens/sign-in/` if there is no `src`.
Set `"screens": "app/screens"` in `hozo.json` or `"hozo": { "screens":
"app/screens" }` in `package.json` to choose a different parent directory.
Use one location. The setting is independent of `components`.

For example, from `src/App.tsx`, supply your own authentication and navigation:

```tsx
import { SignInScreen } from './screens/sign-in'

export function App() {
  return (
    <SignInScreen onSignIn={async ({ email, password }) => {
      await authenticate(email, password)
      openHome()
    }} />
  )
}
```

Reject the promise on failure. The screen shows a generic error and allows
another attempt. On Native, pass the navigation header height as `top` if
the page starts below a header. For a Web-only project without React Native,
exclude `**/*.native.tsx` from the TypeScript project or remove the Native
wrapper. The Web entry resolves `./page` without importing React Native.

Add one screen at a time. The files come from the CLI and belong to the app
after copying. A repeat write leaves identical files alone and refuses a
partial or edited screen. Screens have no `--update`, `--diff`, `--imports`
or `--force` mode. See [RFC 026](../../docs/rfcs/026-hozo-add-screens.md).

## Copy notification settings

Preview with `hozo add screen/settings`, then run
`hozo add screen/settings --write` to create `settings/index.tsx` under the
same screens directory. The copy works independently of the sign-in screen.

```tsx
import { SettingsScreen } from './screens/settings'

export function Settings() {
  return (
    <SettingsScreen
      initialPreferences={{ email: true, weeklySummary: false }}
      onSave={async (preferences) => {
        await saveNotifications(preferences)
      }}
    />
  )
}
```

Mount the screen after loading the initial values. It keeps a local draft
so a parent render cannot discard edits. To switch accounts, give the
screen a new React `key`. Resolve the save promise to announce success or
reject it to keep both values available for retry. While the request runs,
the switches are disabled and repeated presses on Save have no effect.

## Copy a searchable list

Preview with `hozo add screen/search-list`. Add `--write` to copy
`search-list/index.tsx` and its Web and Native page wrappers. For example,
from `src/App.tsx`:

```tsx
import { SearchListScreen } from './screens/search-list'

const places = [
  { id: 'park', label: 'Garden' },
  { id: 'books', label: 'Library' },
]

export function Places() {
  return <SearchListScreen rows={places} onSelect={(id) => openPlace(id)} />
}
```

Give each row a stable, unique string ID. The search ignores case and
surrounding whitespace and matches anywhere in the label. The screen
reports the match count and restores all rows when the query is cleared.
Selection returns the original ID even when labels repeat. Include enough
context in each label for people to distinguish similar choices.

The screen filters in memory and renders every match. On Native, pass
the navigation header height as `top` when needed. A Web-only TypeScript
project can exclude `**/*.native.tsx` as for sign-in.

## Exit codes

The same on every command:

| Code | Means |
| --- | --- |
| `0` | Passed |
| `1` | Findings at or above `--fail-on`: fix the code |
| `2` | The command could not run: fix the invocation or the install |

A `2` names its reason as a string code at the end of the stderr line (`[unknown-option]`), and with
`--format json` also as `{"error": {"code", "message"}}` on stdout.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->
