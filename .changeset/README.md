# Changesets

Every published package releases in lockstep, and past two or three that is not
something to do by hand.

A change that users will notice gets a changeset:

```sh
pnpm changeset
```

It asks which packages moved and whether the move is major, minor or
patch, and writes a small markdown file here. Commit it with the change.
The description becomes the changelog entry, so write it for someone
reading the release notes rather than the diff.

`.changeset/config.json` has all of them as a `fixed` group: they take one
version number between them. Bumping any one bumps all of them. That is
deliberate — `@hozo/vite` and `@hozo/compiler` are halves of one compiler,
and a project holding two Hozo packages at different versions is a support
question nobody wants.

Under `0.x`, a breaking change is a **minor** bump: `0.1.x` → `0.2.0`.
`^0.1.0` does not allow `0.2.0`, so that is the signal semver gives you
before 1.0. Reserve `major` for the deliberate move to 1.0.

Start its entry with `**Breaking:**`, and say what the reader has to do. A
pull request whose title has a `!` fails without one. What counts as breaking,
and in which packages, is in
[RFC 027](../docs/rfcs/027-package-stability.md).

## Releasing

1. Merge the **Version Packages** pull request that the `version` workflow
   opens. It applies every pending changeset: every version bumped, every
   changelog written, the changeset files consumed.
2. Verify that exact versioned source using
   [`docs/release-verification.md`](../docs/release-verification.md): normal CI,
   the full conformance report, the all-platform release dry run and the
   isolated Node 22/24 packed consumers. Keep the run links.
3. Only after those gates pass, tag the resulting commit and push the tag.

```sh
git tag v0.2.0 && git push origin v0.2.0
```

The tag is what publishes. Nothing reaches npm without one, which for a
registry with no undo past 72 hours is worth the extra step.

The same tag publishes the library crates (`hozo_ir`, `hozo_parser`,
`hozo_web`, `hozo_native`, `hozo_cache`) to crates.io, after the npm
packages and at the same version. `scripts/crate-metadata.mjs` writes that
version into `Cargo.toml`, and `pnpm run version` runs it. crates.io has no
unpublish at all, only yank.

## A new registry identity

Normal tagged releases use OIDC and provenance, not long-lived tokens. Neither
registry can configure a Trusted Publisher for a name that does not exist yet.
Use the manual `bootstrap-publish` workflow for that one identity, with a
temporary `NPM_BOOTSTRAP_TOKEN` or `CARGO_BOOTSTRAP_TOKEN`. Then delete the
GitHub secret, revoke the registry token, and configure `iray-tno/hozo` /
`release.yml` as its Trusted Publisher, for npm no earlier than two days before
the next release.

Do not add bootstrap credentials to the normal release workflow or use them
as a fallback for a failed OIDC release. See [Publishing](../CONTRIBUTING.md#publishing).
