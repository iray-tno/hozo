# Review desk

[Open Review desk](https://iray-tno.github.io/hozo/dashboard/) on GitHub Pages.
The landing build publishes the workspace version at this path. Ordinary
Expo development and the isolated consumer exports still use the site root.

A read-only review queue for public GitHub repositories. Starts on
`iray-tno/hozo`. Enter another owner/repository, filter by search text
(title, `#number`, or agent), a `taken:` label, or failed workflows, then
open a PR on GitHub. Uses `@hozo/ui` semantic surface and text tokens so it
adapts to light and dark mode on Web, Android, and iOS. No tokens, GitHub
writes or polling. Refresh manually; GitHub limits anonymous requests.

The last opened repository, agent and failed-only filter are saved on this
device. Switching repositories resets both filters. Draft input, PRs and job
logs are not stored. If storage is unavailable the app works in memory.

Issues shows the open issues among the 100 most recently updated open
issues and PRs. Taken means at least one non-empty `taken:` label; GitHub
assignees do not identify agents. Issue filters reset when leaving the list
and never change the saved review filters.

From the workspace root after installing and building the Hozo packages:

```sh
pnpm --filter @hozo/example-github-dashboard web
pnpm --filter @hozo/example-github-dashboard start
```

The second command starts Expo for Android and iOS. This is a development
app, not an App Store release.

## Android preview

Open [dashboard-apk](https://github.com/iray-tno/hozo/actions/workflows/dashboard-apk.yml?query=branch%3Amain)
while signed in to GitHub. Choose a successful main run, download its
`review-desk-arm64-…` artifact and extract the ZIP. Compare the SHA-256 of
`review-desk.apk` with the run summary. Install on an ARM64 phone by opening
the APK or running `adb install review-desk.apk`. No Metro server is needed.

Each build uses a disposable key, **not** the Showcase or a store key.
Uninstall the previous preview before installing another (this clears its
local settings). The application ID is `io.github.iraytno.hozo.reviewdesk`.
Artifacts expire after 14 days; run the workflow manually for a fresh build.
PR artifacts are for review, not trusted main builds. The workflow checks
the signature, bundled JS and ARM64 libraries, not device rendering.

## What the badges mean

The 30 most recently updated open PRs are compared with the latest 100
pull_request workflow runs, by head SHA. For each workflow only the newest
run in that window counts. Failed takes priority over Running. Passed means
all **observed** runs succeeded, not that required checks or reviews passed.
Other includes cancelled and skipped runs. Not seen means no matching run;
Unavailable means Actions could not be read. External checks, push events
and older pages are not included. PRs sharing a head SHA share its results.

Expand a workflow to request up to 100 jobs for its latest attempt. Finished
jobs show their duration; follow a job link for its logs. Expand **Show files**
on a pull request to request up to 100 changed files on demand, and open any
file's inline diff preview (rendered with `@hozo/ui`'s `CodeBlock`). Expand
**Show reviews** to summarize each reviewer's latest decision and comment.
Use **Ready only** to hide draft pull requests. Refresh closes jobs, files,
and reviews so that old details cannot appear beside a new result.

## Three ways to test the same source

- Workspace: `pnpm --filter @hozo/example-github-dashboard test` runs the
  data tests, TypeScript and a Web export on PRs.
- Before releasing: `pnpm test:packed-consumer` includes an isolated
  tarball install, the same tests, all three Expo exports and a narrow-screen
  Chrome interaction with stubbed GitHub responses. Run it on the release
  candidate; the packed-consumer workflow also runs on dashboard edits.
- Published: the dashboard-npm workflow copies the app outside the workspace,
  replaces direct Hozo dependencies with npm latest and runs the tests and
  three exports weekly, on dashboard edits and after a successful release.
  It can also be dispatched manually. None of these exports prove how the
  app renders on a phone.

Track friction in Hozo issues with the affected screen and package version
([#3047](https://github.com/iray-tno/hozo/issues/3047)).
