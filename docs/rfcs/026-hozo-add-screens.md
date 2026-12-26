# RFC 026: Copy a whole screen with `hozo add`

- **Status**: Implemented. See [sign-in](../../packages/cli/README.md#copy-a-sign-in-screen), [settings](../../packages/cli/README.md#copy-notification-settings) and [searchable list](../../packages/cli/README.md#copy-a-searchable-list).
- **Tracking issue**: [#3049](https://github.com/iray-tno/hozo/issues/3049)
- **Target package**: `@hozo/cli`
- **Baseline**: `c7663741`

## 1. What the app gets

A sign-in form can have labelled inputs and still leave the first error
behind the keyboard. A search field can work and still lose focus every
time the result count changes. Ship these interactions as editable project
source, with the same checks on the files a developer actually copies.

The commands below preview a copy, write it, then leave the app
to mount the exported component in its own route.

```sh
hozo add screen/sign-in
hozo add screen/sign-in --write
```

| Name | Entry relative to the screens directory | Named export | App supplies |
| --- | --- | --- | --- |
| `screen/sign-in` | `sign-in/index.tsx` | `SignInScreen` | An async submit callback and any navigation on success |
| `screen/settings` | `settings/index.tsx` | `SettingsScreen` | Initial preferences and an async save callback |
| `screen/search-list` | `search-list/index.tsx` | `SearchListScreen` | Rows with stable IDs and labels, and a selection callback |

The copy uses public `@hozo/ui` components and the project's theme. It
contains no router setup, account service, persistence or sample records.
Fixtures supply those boundaries so the screen can run in isolation.

## 2. Names, paths and writes

At the baseline, a dry run in `examples/storybook-demo` plans
`src/components/ui/button.tsx` for `button`. It rejects `screen/sign-in`
with `unknown-component` and exit 2. Recognize the literal `screen/` prefix
before component alias matching in [add.mjs](../../packages/cli/src/add.mjs).
Only exact names from the table are valid. Never turn a user-supplied
suffix into a filesystem path.

- Accept one screen per invocation. Reject unknown screens, mixed component
  and screen requests, and multiple screens before writing. Suggest the
  available names. Keep `button`, `theme` and multi-component adds as in
  [RFC 012](012-hozo-add.md).
- Default to `src/screens` if `src` exists, otherwise `screens`. Allow a
  project-relative `screens` setting in `hozo.json` or `hozo.screens` in
  `package.json`. Setting both is a conflict. Resolve this independently of
  `components`. Reject empty or absolute paths, traversal outside the
  project and symbolic links or junctions in the destination path.
- `hozo add --list` gains a Screens section. In JSON keep the existing
  `components` rows unchanged and add `screens` rows with `name` and
  project-relative `file`. List only shipped screens, starting with sign-in.
- Follow the [CLI conventions](011-hozo-cli.md). A dry run and `--write`
  produce the same plan. Report the source package and version, destination,
  each file's action, missing dependencies and the install command. In
  `--format json` use the existing plan fields, with `@hozo/cli` as upstream
  and an empty `callers` array. Print the import to use in text mode.
  Require an installed `@hozo/ui` as today. Never install packages, edit
  routes or change the app's stylesheet.

## 3. Ownership after copying

Keep one source directory per screen under `packages/cli/screens/`.
Publish these files as data outside the CLI's runtime `src` tree. Keep
helpers private to each screen directory so one copy can change without
changing another. Use a per-screen file list and verify it against the
packed package, including any `.native.tsx` siblings.

People will wire the screen to their data, validation and navigation.
There is no automatic update. Omit the component origin header so
`hozo square` never suggests a component update for a screen. Reject
`--update`, `--diff`, `--imports` and `--force` for screen requests.
The developer can preview a newer copy in a separate project and compare
it with Git.

| Target screen directory | Result |
| --- | --- |
| Absent or empty | Plan `create` for every file. Write only with `--write` |
| All expected files present and identical | Report `same`, leave extra app files alone |
| Edited, partial or otherwise occupied | Exit 2 and name the conflicts. Leave the whole directory untouched |

Check the entire plan before writing. Use exclusive creation to avoid
overwriting a file that appeared after the check. On an I/O failure report
the paths already created, exit 2 and leave them in place. Successful plans
and writes exit 0. Usage and configuration errors exit 2.

## 4. Interaction contract

### Sign-in

Label email and password explicitly. Mask the password and keep it out of
logs and error messages. Validate both values on submit, including the
first attempt when no field has been marked invalid yet. On Web, Enter
and the submit button take the same path. Focus the first invalid field
and expose its error. Follow the [forms guide](../../apps/landing/src/content/docs/docs/guides/forms.mdx)
for the real submit control and the different Native focus behaviour.
While a request is pending, prevent a second submission. A rejection
announces a safe error and re-enables submission without moving focus to
an unrelated field.

### Settings

Start with labelled notification preferences. A change updates the
displayed switch state immediately. Save the draft once per activation,
prevent duplicate saves and announce success. A failed save keeps the
edited values available for retry. Test the label and state together,
including keyboard toggling and focus after a failed save.

### Searchable list

Filter the supplied rows locally by label. Keep focus in the search field
while typing and expose the result count, including zero. Clearing the
query restores all rows. Each row is a named action. Activating a filtered
row returns its original ID even when two rows have the same label.

### Platform boundaries

Keep shared TSX free of DOM tags. For screens with text entry follow the
[keyboard guide](../../apps/landing/src/content/docs/docs/guides/keyboard.md).
Use a Native wrapper with `KeyboardAvoidingView` around a scrolling page,
allow for the navigation header offset and let a handled tap reach the
button while the keyboard is up. Keep the Web wrapper free of React Native
imports. Use the normal app compiler on both platforms. No new lowering
or public widget is required.

## 5. Evidence and stopping point

The budget is four merged PRs. This RFC is the first. The next three add
sign-in (including the shared CLI path and test setup), settings, then
the searchable list. Each updates this RFC and the CLI guide. A fourth
screen needs a concrete request.

For each screen, run the packed CLI in a clean consumer. Check dry run,
JSON, both default roots, configured paths, repeat writes and refusals.
Include a partial copy and an edited helper, and verify existing bytes
stay intact. Keep the component and theme tests green. Type-check and
compile the actual output with the Web and Metro integrations. Compare
the exercised fixture with that output so a hand-maintained demo cannot
pass in its place.

| Screen | Web keyboard and screen-reader text | Android and iOS screenshots |
| --- | --- | --- |
| Sign-in | Tab order, Enter, first invalid field and error, submit once, retry | Last field with keyboard open and reachable submit action, then validation errors |
| Settings | Switch name and state, Space, pending save and retry feedback | Edited switches and a failed save retaining the draft |
| Searchable list | Search name, count, empty result, clear and activate by ID | A filtered result with the keyboard open, then no matches |

Run the Storybook axe audit in light and dark and review the expected
screen-reader text with the existing utterance checks. Exercise the
keyboard paths in a browser. Record links to the Web results and both
platform screenshots in each screen PR. Automated utterances and
screenshots do not establish what VoiceOver or TalkBack speaks. Close
#3049 when all three copies meet the table and the packed checks pass.
